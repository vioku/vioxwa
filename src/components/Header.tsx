import { useEffect, useState } from 'react'
import { CheckIcon, InboxArrowDownIcon } from '@heroicons/react/24/outline'
import { loadRules } from '../storage/rules.ts'
import { RULES_KEY } from '../storage/keys.ts'

interface HeaderProps {
  enabled: boolean;
  onToggle: () => void;
}

export default function Header({ enabled, onToggle }: HeaderProps) {
  const [ruleCount, setRuleCount] = useState(0)
  const [unreadState, setUnreadState] = useState<'idle' | 'busy' | 'done' | 'err'>('idle')
  const [unreadTitle, setUnreadTitle] = useState('Process unread chats')

  useEffect(() => {
    let alive = true
    loadRules().then((rules) => {
      if (alive) setRuleCount(rules.length)
    })
    const onChange = (changes: any, areaName: string) => {
      if (areaName !== 'local' || !changes?.[RULES_KEY]) return
      const v = changes[RULES_KEY].newValue
      if (alive) setRuleCount(Array.isArray(v) ? v.length : 0)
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

  async function sendProcessUnread(tabId: number) {
    try {
      return await chrome.tabs.sendMessage(tabId, { type: 'process-unread' })
    } catch {
      // Jika extension baru di-reload tanpa refresh WA Web, suntik ulang relay content.js.
      if (chrome?.scripting?.executeScript) {
        await chrome.scripting.executeScript({
          target: { tabId },
          files: ['content.js'],
        })
        return await chrome.tabs.sendMessage(tabId, { type: 'process-unread' })
      }
      throw new Error('Refresh web.whatsapp.com tab first')
    }
  }

  async function handleProcessUnread() {
    if (unreadState === 'busy') return
    setUnreadState('busy')
    setUnreadTitle('Processing unread chats...')
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (!tab?.id || !tab.url?.startsWith('https://web.whatsapp.com')) {
        setUnreadState('err')
        setUnreadTitle('Open web.whatsapp.com tab first')
      } else {
        const res = await sendProcessUnread(tab.id)
        if (res?.ok) {
          setUnreadState('done')
          setUnreadTitle(`Queued ${res.count ?? 0} unread chat(s)`)
        } else {
          setUnreadState('err')
          setUnreadTitle(res?.error || 'Failed to process unread')
        }
      }
    } catch {
      setUnreadState('err')
      setUnreadTitle('Refresh web.whatsapp.com tab first')
    }
    setTimeout(() => {
      setUnreadState('idle')
      setUnreadTitle('Process unread chats')
    }, 2500)
  }

  return (
    <header className="nb-header">
      <div>
        <h1 className="nb-title">./vioXwa</h1>
        <p className="nb-sub">
          made with
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="m11.645 20.91-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z" />
          </svg>
          by viokuJSX
        </p>
      </div>
      <div className="nb-head-right">
        <div className="nb-head-count" aria-label={`${ruleCount} rules`} aria-live="polite">
          <span className="nb-head-count-num">{ruleCount}</span>
          <span className="nb-head-count-label">Rules</span>
        </div>
        <button
          type="button"
          className={
            unreadState === 'err' ? 'nb-icon-btn danger' : 'nb-icon-btn'
          }
          title={unreadTitle}
          aria-label={unreadTitle}
          disabled={unreadState === 'busy'}
          onClick={() => void handleProcessUnread()}
        >
          {unreadState === 'done' ? <CheckIcon /> : <InboxArrowDownIcon />}
        </button>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Aktifkan extension"
          className={enabled ? 'nb-toggle on' : 'nb-toggle'}
          onClick={onToggle}
        >
          <span className="nb-knob" />
        </button>
      </div>
    </header>
  )
}
