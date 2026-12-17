import { evaluateMessage } from './engine/processor.ts'
import { appendActivityMessage } from './storage/activity.ts'
import { loadBlacklist } from './storage/blacklist.ts'
import { loadConfig } from './storage/config.ts'
import { loadCooldowns, recordCooldown } from './storage/cooldown.ts'
import { loadRules } from './storage/rules.ts'
import { loadVariables } from './storage/variables.ts'
import type { NormalizedMessage } from './types.ts'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// Antrean terpisah:
// - evalQueue: evaluasi rule & tulis cooldown berurutan (bebas race condition, tidak terblokir delay kirim)
// - activityQueue: tulis activity berurutan agar pesan masuk & balasan tidak saling timpa
// - sendQueue: kirim balasan FIFO agar open chat, typing, dan delay between chats tidak bentrok
let evalQueue: Promise<unknown> = Promise.resolve()
let activityQueue: Promise<void> = Promise.resolve()
let sendQueue: Promise<void> = Promise.resolve()
let lastChatSentAt = 0
let lastChatKey = ''

function enqueueEval<T>(task: () => Promise<T>): Promise<T> {
  const next = evalQueue.then(task, task)
  evalQueue = next.catch(() => {})
  return next
}

function enqueueActivity(task: () => Promise<void>): Promise<void> {
  const next = activityQueue.then(task, task)
  activityQueue = next.catch(() => {})
  return next
}

function enqueueSend(task: () => Promise<void>): Promise<void> {
  const next = sendQueue.then(task, task)
  sendQueue = next.catch(() => {})
  return next
}

function sendChatActionToTab(
  tabId: number,
  chatId: string,
  action: 'open' | 'read' | 'typing-start' | 'typing-stop' | 'close',
  duration?: number
): Promise<{ ok: boolean; error?: string | null }> {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(
      tabId,
      { type: 'chat-action', chatId, action, duration },
      (res: any) => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message })
          return
        }
        resolve(res ?? { ok: false, error: 'no response' })
      }
    )
  })
}

function sendReplyToTab(
  tabId: number,
  chatId: string,
  text: string,
  fallbackChatId?: string
): Promise<{ ok: boolean; error?: string | null }> {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(
      tabId,
      { type: 'send-reply', chatId, text, fallbackChatId },
      (res: any) => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message })
          return
        }
        resolve(res ?? { ok: false, error: 'no response' })
      }
    )
  })
}

async function fetchApiReplies(
  url: string,
  headers: Array<{ key: string; value: string }>,
  msg: NormalizedMessage
): Promise<string[]> {
  const hdrs: Record<string, string> = { 'Content-Type': 'application/json' }
  for (const h of headers) {
    if (h.key) hdrs[h.key] = h.value
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: hdrs,
    body: JSON.stringify({
      who: './vioXwa',
      query: {
        sender: msg.phone || msg.name,
        message: msg.text,
      },
    }),
  })

  if (!res.ok) {
    console.warn(`[./vioXwa] API HTTP ${res.status}, membaca response sebagai reply`)
  }

  const contentType = res.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    const data: any = await res.json()
    if (Array.isArray(data?.replies) && data.replies.length > 0) {
      return data.replies
        .map((r: unknown) =>
          typeof r === 'string' ? r : String((r as any)?.message ?? '')
        )
        .filter((s: string) => s.trim() !== '')
    }
    const single =
      typeof data === 'string'
        ? data
        : typeof data?.reply === 'string'
          ? data.reply
          : typeof data?.message === 'string'
            ? data.message
            : JSON.stringify(data)
    return single && single.trim() !== '' ? [single] : []
  }

  const text = (await res.text()).trim()
  if (!res.ok && !text) {
    throw new Error(`API HTTP ${res.status}`)
  }
  return text ? [text] : []
}

async function handleIncomingMessage(
  msg: NormalizedMessage,
  tabId?: number
): Promise<Record<string, unknown>> {
  // 1. Evaluasi & pencatatan cooldown berjalan ketat FIFO dalam evalQueue.
  const evaluated = await enqueueEval(async () => {
    await enqueueActivity(() => appendActivityMessage({ ...msg, dir: 'in' }))

    const [config, rules, globalBlacklist, customVariables, cooldowns] =
      await Promise.all([
        loadConfig(),
        loadRules(),
        loadBlacklist(),
        loadVariables(),
        loadCooldowns(),
      ])

    const result = evaluateMessage(msg, {
      config,
      rules,
      globalBlacklist,
      customVariables,
      cooldowns,
    })

    if (!result.matched) {
      if (result.reason !== 'empty_text') {
        console.info('[./vioXwa] skip:', result.reason, {
          phone: msg.phone,
          text: msg.text,
        })
      }
      return { ok: true as const, matched: false as const, reason: result.reason }
    }

    const chatId = msg.chatId || (msg.phone ? `${msg.phone}@c.us` : '')
    if (!tabId || !chatId) {
      return { ok: false as const, error: 'tabId atau chatId tidak tersedia' }
    }

    // Catat cooldown di dalam evalQueue agar pesan kedua di milidetik sama langsung terdeteksi.
    await recordCooldown(result.rule.id, result.senderKey)

    return {
      ok: true as const,
      matched: true as const,
      config,
      result,
      chatId,
    }
  })

  if (!evaluated.ok) {
    return evaluated
  }
  if (!evaluated.matched) {
    return evaluated
  }

  const { config, result, chatId } = evaluated
  if (!tabId) {
    return { ok: false, error: 'tabId tidak tersedia' }
  }

  let replies: string[] = []
  if (result.action.type === 'text') {
    replies = result.action.replies
  } else {
    try {
      replies = await fetchApiReplies(
        result.action.url,
        result.action.headers,
        msg
      )
    } catch (e) {
      console.warn('[./vioXwa] API reply gagal:', e)
      return { ok: false, error: String(e) }
    }
  }

  if (replies.length === 0) {
    return { ok: true, matched: true, sent: 0 }
  }

  await enqueueSend(async () => {
    // 2. Jalankan delay between chats (bila berbeda chat dari pengiriman terakhir).
    if (lastChatSentAt > 0 && lastChatKey !== chatId) {
      const gapMs = config.delaySec * 1000
      const elapsed = Date.now() - lastChatSentAt
      if (elapsed < gapMs) {
        await sleep(gapMs - elapsed)
      }
    }

    // 3. Open chat.
    await sendChatActionToTab(tabId, chatId, 'open')

    // 4. Tandai terbaca.
    await sendChatActionToTab(tabId, chatId, 'read')

    for (const replyText of replies) {
      // 5. Delay before reply + efek typing.
      if (result.delayMs > 0) {
        await sendChatActionToTab(tabId, chatId, 'typing-start', result.delayMs)
        await sleep(result.delayMs)
        // 6. Delay selesai -> hentikan efek typing.
        await sendChatActionToTab(tabId, chatId, 'typing-stop')
      }

      // 7. Kirim balasan (sertakan fallback @c.us jika chatId berupa @lid).
      const fallbackChatId =
        chatId.endsWith('@lid') && msg.phone && !msg.phone.includes('@')
          ? `${msg.phone}@c.us`
          : undefined
      const sent = await sendReplyToTab(tabId, chatId, replyText, fallbackChatId)
      if (!sent.ok) {
        console.warn('[./vioXwa] gagal kirim balasan:', sent.error, {
          chatId,
          fallbackChatId,
        })
        continue
      }
      lastChatSentAt = Date.now()
      lastChatKey = chatId
      await enqueueActivity(() =>
        appendActivityMessage({
          ...msg,
          name: 'Bot',
          text: replyText,
          timestamp: lastChatSentAt,
          status: 'read',
          dir: 'out',
        })
      )
    }

    // 8. Tutup chat setelah semua balasan terkirim.
    await sendChatActionToTab(tabId, chatId, 'close')
  })

  return { ok: true, matched: true, ruleId: result.rule.id, sent: replies.length }
}

chrome.runtime.onInstalled.addListener(() => {
  console.log('[./vioXwa] background installed')
})

chrome.runtime.onMessage.addListener((msg: any, sender: any, sendResponse: any) => {
  if (msg?.type === 'incoming-message' && msg.msg) {
    handleIncomingMessage(msg.msg as NormalizedMessage, sender?.tab?.id).then(
      sendResponse,
      (e) => sendResponse({ ok: false, error: String(e) })
    )
    return true
  }

  console.log('[./vioXwa] background got message:', msg)
  sendResponse({ ok: true, echo: msg })
  return true
})
