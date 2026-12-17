import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { TrashIcon } from '@heroicons/react/24/outline'
import ConfirmModal from '../components/ConfirmModal.tsx'
import { clearActivity, loadActivity } from '../storage/activity.ts'
import { ACTIVITY_KEY } from '../storage/keys.ts'
import type { ActivityChat } from '../types.ts'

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

function unreadCount(chat: ActivityChat): number {
  return chat.messages.filter((m) => m.dir === 'in' && m.status === 'unread')
    .length
}

export default function Activity() {
  const navigate = useNavigate()
  const [chats, setChats] = useState<ActivityChat[] | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    let alive = true
    loadActivity().then((data) => {
      if (alive) setChats(data)
    })
    const onChange = (changes: any, areaName: string) => {
      if (areaName !== 'local' || !changes?.[ACTIVITY_KEY]) return
      const v = changes[ACTIVITY_KEY].newValue
      if (alive) setChats(Array.isArray(v) ? v : [])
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
  }, [])

  const list = chats ?? []

  async function doClear() {
    setConfirmClear(false)
    await clearActivity()
    setChats([])
  }

  return (
    <section className="nb-page">
      {list.length === 0 ? (
        <p className="nb-empty">
          {chats === null ? 'Loading...' : 'No messages yet.'}
        </p>
      ) : (
        <ul className="nb-list">
          {list.map((chat) => {
            const last = chat.messages[chat.messages.length - 1]
            const unread = unreadCount(chat)
            return (
              <li key={chat.phone}>
                <button
                  type="button"
                  className="nb-chat-row"
                  onClick={() =>
                    navigate(`/activity/${encodeURIComponent(chat.phone)}`)
                  }
                >
                  <span className="nb-avatar" aria-hidden="true">
                    {(chat.name || chat.phone).charAt(0).toUpperCase()}
                  </span>
                  <span className="nb-chat-main">
                    <span className="nb-chat-name">{chat.name}</span>
                    <span className="nb-chat-preview">
                      {last ? `${last.dir === 'out' ? 'You: ' : ''}${last.text}` : ''}
                    </span>
                  </span>
                  <span className="nb-chat-side">
                    <span className="nb-chat-time">
                      {last ? fmtTime(last.timestamp) : ''}
                    </span>
                    {unread > 0 && (
                      <span className="nb-unread">{unread}</span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <button
        type="button"
        className="nb-clear-fab"
        aria-label="Clear activity"
        onClick={() => setConfirmClear(true)}
      >
        <TrashIcon />
      </button>

      {confirmClear && (
        <ConfirmModal
          title="Clear activity?"
          message="All recorded messages will be permanently removed."
          confirmLabel="Clear"
          onConfirm={() => void doClear()}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </section>
  )
}
