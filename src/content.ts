console.log('[./vioXwa] content loaded on', location.href)

function requestPage<T = any>(
  type: string,
  resultType: string,
  payload: Record<string, unknown> = {},
  timeoutMs = 10000
): Promise<T> {
  return new Promise((resolve, reject) => {
    const reqId = `${Date.now()}-${Math.random().toString(36).slice(2)}`

    const handler = (ev: MessageEvent) => {
      if (ev.source !== window) return
      const d: any = ev.data
      if (
        d?.source === 'vioxwa' &&
        d?.type === resultType &&
        d?.reqId === reqId
      ) {
        window.removeEventListener('message', handler)
        clearTimeout(t)
        resolve(d as T)
      }
    }

    const t = setTimeout(() => {
      window.removeEventListener('message', handler)
      reject(new Error(`timeout tunggu content-main (${type})`))
    }, timeoutMs)

    window.addEventListener('message', handler)
    window.postMessage({ source: 'vioxwa', type, reqId, ...payload }, '*')
  })
}

// Teruskan pesan masuk dari MAIN world ke background service worker.
// Otomatis lepas listener jika extension baru di-reload (context invalidated).
const onWindowMessage = (ev: MessageEvent) => {
  if (!chrome?.runtime?.id) {
    window.removeEventListener('message', onWindowMessage)
    return
  }
  if (ev.source !== window) return
  const d: any = ev.data
  if (d?.source !== 'vioxwa' || d?.type !== 'incoming-message' || !d.msg) return

  try {
    chrome.runtime.sendMessage({ type: 'incoming-message', msg: d.msg }, () => {
      void chrome.runtime.lastError
    })
  } catch {
    window.removeEventListener('message', onWindowMessage)
  }
}

window.addEventListener('message', onWindowMessage)

chrome.runtime.onMessage.addListener((msg: any, _sender: any, sendResponse: any) => {
  ;(async () => {
    if (msg?.type === 'wpp-status') {
      const d = await requestPage('wpp-status', 'wpp-status-result', {}, 5000)
      return {
        ok: true,
        exists: d.exists,
        ready: d.ready,
        authenticated: d.authenticated,
        error: d.error,
      }
    }
    if (msg?.type === 'process-unread') {
      const d = await requestPage(
        'process-unread',
        'process-unread-result',
        {},
        15000
      )
      return { ok: Boolean(d.ok), count: d.count ?? 0, error: d.error ?? null }
    }
    if (msg?.type === 'chat-action') {
      const d = await requestPage(
        'chat-action',
        'chat-action-result',
        { chatId: msg.chatId, action: msg.action, duration: msg.duration },
        10000
      )
      return { ok: Boolean(d.ok), error: d.error ?? null }
    }
    if (msg?.type === 'send-reply') {
      const d = await requestPage(
        'send-reply',
        'send-reply-result',
        { chatId: msg.chatId, text: msg.text, fallbackChatId: msg.fallbackChatId },
        15000
      )
      return { ok: Boolean(d.ok), error: d.error ?? null }
    }
    return { ok: true, url: location.href }
  })().then(sendResponse, (e) => sendResponse({ ok: false, error: String(e) }))
  return true
})
