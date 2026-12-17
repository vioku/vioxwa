import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  ArrowsPointingOutIcon,
  CalendarDaysIcon,
  ClockIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  PauseIcon,
  PaperAirplaneIcon,
  PlusIcon,
} from '@heroicons/react/24/outline'
import { loadRules, saveRules, updateRule, type StoredRule } from '../storage/rules.ts'

const MODE_LABEL: Record<string, string> = {
  exact: 'Exact',
  similar: 'Similar',
  pattern: 'Pattern',
  regex: 'Expert',
}

const UNIT_SHORT: Record<string, string> = {
  seconds: 's',
  minutes: 'm',
  hours: 'h',
  days: 'd',
}

function fmtShortMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  const s = ms / 1000
  return `${Number.isInteger(s) ? s : s.toFixed(1)}s`
}

function modeName(rule: StoredRule): string {
  if (rule.match.type === 'all') return 'All'
  return MODE_LABEL[rule.match.mode] ?? rule.match.mode
}

function matchText(rule: StoredRule): string {
  if (rule.match.type === 'all') return 'Every incoming message'
  return rule.match.text
}

function replyPreview(rule: StoredRule): { kind: 'text' | 'api'; text: string } {
  if (rule.reply.type === 'text') {
    return { kind: 'text', text: rule.reply.texts[0] ?? '(empty)' }
  }
  return { kind: 'api', text: rule.reply.url || '(no url)' }
}

function delayLabel(rule: StoredRule): string {
  const { minMs, maxMs } = rule.delay
  if (minMs === maxMs) return fmtShortMs(minMs)
  return `${fmtShortMs(minMs)}-${fmtShortMs(maxMs)}`
}

function cooldownLabel(rule: StoredRule): string {
  const { value, unit } = rule.cooldown
  return `${value}${UNIT_SHORT[unit] ?? unit}`
}

export default function Rules() {
  const navigate = useNavigate()
  const [rules, setRules] = useState<StoredRule[] | null>(null)

  useEffect(() => {
    loadRules().then(setRules)
  }, [])

  async function toggleRule(id: string, enabled: boolean) {
    setRules((prev) =>
      prev ? prev.map((r) => (r.id === id ? { ...r, enabled } : r)) : prev
    )
    await updateRule(id, { enabled })
  }

  const [dragId, setDragId] = useState<string | null>(null)
  const rulesRef = useRef<StoredRule[] | null>(null)
  useEffect(() => {
    rulesRef.current = rules
  }, [rules])

  function liveMove(draggedId: string, targetId: string, after: boolean) {
    setRules((prev) => {
      if (!prev) return prev
      const from = prev.findIndex((r) => r.id === draggedId)
      const target = prev.findIndex((r) => r.id === targetId)
      if (from < 0 || target < 0) return prev
      if (!after && from === target - 1) return prev
      if (after && from === target + 1) return prev
      const item = prev[from]
      const without = prev.filter((r) => r.id !== draggedId)
      let to = without.findIndex((r) => r.id === targetId)
      if (to < 0) to = without.length
      if (after) to += 1
      return [...without.slice(0, to), item, ...without.slice(to)]
    })
  }

  if (rules === null) {
    return (
      <section className="nb-page">
        <p className="nb-empty">Loading...</p>
      </section>
    )
  }

  if (rules.length === 0) {
    return (
      <section className="nb-page">
        <div className="nb-empty-center">
          <p className="nb-empty">No rules yet.</p>
          <button
            type="button"
            className="nb-btn"
            onClick={() => navigate('/rules/new')}
          >
            Create New Rule
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="nb-page">
      <ul className="nb-list">
        {rules.map((r, i) => {
          const reply = replyPreview(r)
          const dragging = dragId === r.id
          return (
            <li key={r.id}>
              <article
                className={'nb-card nb-clickable' + (dragging ? ' dragging' : '')}
                draggable
                onClick={() => navigate(`/rules/${r.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    navigate(`/rules/${r.id}`)
                  }
                }}
                role="link"
                tabIndex={0}
                aria-label={`Edit rule ${matchText(r)}`}
                onDragStart={(e) => {
                  setDragId(r.id)
                  e.dataTransfer.effectAllowed = 'move'
                  try {
                    e.dataTransfer.setData('text/plain', r.id)
                  } catch {
                    // abaikan, drag tetap jalan di Chromium
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  if (!dragId || dragId === r.id) return
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
                  liveMove(dragId, r.id, e.clientY - rect.top > rect.height / 2)
                }}
                onDragEnd={() => {
                  setDragId(null)
                  if (rulesRef.current) void saveRules(rulesRef.current)
                }}
              >
                <div className="nb-stack">
                  <div className="nb-rule-top">
                    <ArrowsPointingOutIcon className="nb-grip" aria-hidden="true" />
                    <span className="nb-rule-index">#{i + 1}</span>
                    <span className="nb-mode-chip">
                      <MagnifyingGlassIcon />
                      {modeName(r)}
                    </span>
                    <span className="nb-rule-match">{matchText(r)}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={r.enabled}
                      aria-label={`Turn rule ${matchText(r)} ${r.enabled ? 'off' : 'on'}`}
                      className={r.enabled ? 'nb-toggle sm on' : 'nb-toggle sm'}
                      onClick={(e) => { e.stopPropagation(); void toggleRule(r.id, !r.enabled) }}
                    >
                      <span className="nb-knob" />
                    </button>
                  </div>
                  <div className="nb-reply-box">
                    {reply.kind === 'text' ? <PaperAirplaneIcon /> : <LinkIcon />}
                    <span className="nb-reply-text">{reply.text}</span>
                  </div>
                  <div className="nb-rule-meta">
                    <span>
                      <ClockIcon />
                      {delayLabel(r)}
                    </span>
                    <span>
                      <PauseIcon />
                      {cooldownLabel(r)}
                    </span>
                    {r.schedule?.enabled && (
                      <span>
                        <CalendarDaysIcon />
                        {`${r.schedule.start}-${r.schedule.end}`}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        className="nb-fab"
        aria-label="Add rule"
        onClick={() => navigate('/rules/new')}
      >
        <PlusIcon />
      </button>
    </section>
  )
}
