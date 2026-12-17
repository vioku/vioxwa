import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ChevronLeftIcon } from '@heroicons/react/24/outline'
import { loadActivity, markChatRead } from '../storage/activity.ts'
import { ACTIVITY_KEY } from '../storage/keys.ts'
import type { ActivityChat, ActivityMessage } from '../types.ts'

function fmtTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

function dayKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

function dayLabel(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  if (sameDay) return 'Today'
  try {
    return d.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

export default function ChatView() {
  const navigate = useNavigate()
  const { phone } = useParams()
  const [chat, setChat] = useState<ActivityChat | null | undefined>(undefined)

  useEffect(() => {
    let alive = true
    const id = phone ? decodeURIComponent(phone) : ''
    loadActivity().then((chats) => {
      if (!alive) return
      const found = chats.find((c) => c.phone === id) ?? null
      setChat(found)
      if (found) void markChatRead(id)
    })
    const onChange = (changes: any, areaName: string) => {
      if (areaName !== 'local' || !changes?.[ACTIVITY_KEY]) return
      const list = changes[ACTIVITY_KEY].newValue
      if (!alive || !Array.isArray(list)) return
      const found = (list as ActivityChat[]).find((c) => c.phone === id) ?? null
      setChat(found)
    }
    try {
      chrome?.storage?.onChanged?.addListener(onChange)
    } catch {
      // dev tab: tanpa live update
    }
    return () => {
      alive = false
      try {
        chrome?.storage?.onChanged?.removeListener(onChange)
      } catch {
        // abaikan
      }
    }
  }, [phone])

  const showName = chat?.chatType === 'group'

  const blocks = useMemo(() => {
    if (!chat) return []
    const out: Array<{ key: string; divider: string | null; m: ActivityMessage }> =
      []
    let last = ''
    chat.messages.forEach((m, i) => {
      const day = dayKey(m.timestamp)
      out.push({
        key: `${m.timestamp}-${i}`,
        divider: day !== last ? dayLabel(m.timestamp) : null,
        m,
      })
      last = day
    })
    return out
  }, [chat])

  if (chat === undefined) {
    return (
      <section className="nb-page">
        <p className="nb-empty">Loading...</p>
      </section>
    )
  }

  if (chat === null) {
    return (
      <section className="nb-page">
        <div className="nb-backrow">
          <button
            type="button"
            className="nb-icon-btn"
            aria-label="Back to Activity"
            onClick={() => navigate('/activity')}
          >
            <ChevronLeftIcon />
          </button>
          <h2>Not found</h2>
        </div>
        <p className="nb-empty">Conversation not found.</p>
      </section>
    )
  }

  return (
    <section className="nb-page nb-page--flush">
      <div className="nb-backrow nb-stickybar">
        <button
          type="button"
          className="nb-icon-btn"
          aria-label="Back to Activity"
          onClick={() => navigate('/activity')}
        >
          <ChevronLeftIcon />
        </button>
        <div>
          <h2>{chat.name}</h2>
          <p className="nb-subtitle">{chat.phone}</p>
        </div>
      </div>

      <div className="nb-chatview">
        {blocks.map(({ key, divider, m }) => (
          <div key={key} className="nb-msg-group">
            {divider && <div className="nb-day">{divider}</div>}
            <div className={`nb-bubble ${m.dir}`}>
              {showName && m.dir === 'in' && (
                <span className="nb-b-name">{m.name}</span>
              )}
              <span className="nb-b-text">{m.text}</span>
              <span className="nb-b-time">{fmtTime(m.timestamp)}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
