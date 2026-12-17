import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  FunnelIcon,
  InformationCircleIcon,
  MinusIcon,
  NoSymbolIcon,
  PauseIcon,
  PlusIcon,
  ShieldCheckIcon,
  VariableIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import BottomSheet from '../components/BottomSheet.tsx'
import ConfirmModal from '../components/ConfirmModal.tsx'
import InfoModal from '../components/InfoModal.tsx'
import { resolveSystemVariable } from '../engine/systemVars.ts'
import { normalizePhone } from '../storage/blacklist.ts'
import {
  appendRule,
  DEFAULT_SCHEDULE,
  deleteRule,
  loadRules,
  updateRule,
} from '../storage/rules.ts'
import {
  loadVariables,
  SYSTEM_VARIABLES,
  type CustomVariable,
  type SystemVariable,
} from '../storage/variables.ts'

type MatchTab = 'all' | 'specific'
type MatchModeId = 'exact' | 'similar' | 'pattern' | 'regex'

interface MatchExample {
  pattern: string;
  meaning: string;
}

interface MatchMode {
  id: MatchModeId;
  title: string;
  subtitle: string;
  description: string;
  fullDescription: string;
  examples?: MatchExample[];
}

const MATCH_MODES: MatchMode[] = [
  {
    id: 'exact',
    title: 'Exact',
    subtitle: 'Exact match',
    description:
      'The message must be exactly the same as this text. Letter case and extra spaces are ignored.',
    fullDescription:
      'Ignores accents, letter case, and extra spaces.\n\nEmoji, punctuation, and certain special characters are also ignored unless they are used in your rule.\n\nSeparate words with a comma.',
  },
  {
    id: 'similar',
    title: 'Similar',
    subtitle: 'Similarity match',
    description:
      'Also recognizes typos and different word orders of similar length.',
    fullDescription:
      'Replies to variations of different messages.\n\nThis extension uses an algorithm to calculate a confidence score. You can change the threshold value in this extension\u2019s settings.\n\nSeparate different messages with `//`.\n\nThis option can only match messages of similar length. If you want to reply to messages containing a specific word or pattern, please use pattern matching.',
  },
  {
    id: 'pattern',
    title: 'Pattern',
    subtitle: 'Pattern match',
    description:
      'Use * for any text: *hello* matches every message containing hello.',
    fullDescription:
      'Reply if...\nMessage starts with \'Test\': `test*`\nMessage ends with \'Test\': `*test`\nMessage contains \'test\': `*test*`\n\nUsage:\n`*` means [anything]\n`//` means [or]. Use it to add different messages as conditions.',
    examples: [
      { pattern: 'Hey*how are you?', meaning: 'means \'Hey, how are you?\'' },
      { pattern: 'Thank*', meaning: 'means \'Thank you.\' or \'Thank you very much\'' },
      { pattern: '*Test//Test*', meaning: 'means if the message ends or starts with \'Test\'' },
    ],
  },
  {
    id: 'regex',
    title: 'Expert',
    subtitle: 'Expert pattern match (RegEx)',
    description: 'For experts: write a regular expression.',
    fullDescription:
      'This option helps you set any condition you want. The possibilities are endless. Just a little tricky. Anything is possible, just try it!\nSearch the internet for the keyword "regular expression or regex", reference: regular-expressions.info\n(Matching is case-insensitive)',
    examples: [
      { pattern: '10*', meaning: 'replies to 1, 10, 100, and so on' },
      { pattern: 'Hi+', meaning: 'replies to Hi, Hii, Hiii, and so on.' },
      { pattern: '.{10,}', meaning: 'replies if the message has 10 characters or more.' },
      { pattern: '[0-9]{4}', meaning: 'replies if the message is any PIN (4 digits).' },
      { pattern: 'Coo+l, Co{2,}l', meaning: 'both reply to Cool, Coool, Cooool, and so on' },
      { pattern: '\\S+@\\w+\\.([a-z]|\\.){1,6}', meaning: 'replies to any email address' },
    ],
  },
]

type ReplyTab = 'text' | 'api'
type SendMode = 'first' | 'all' | 'random'

const SEND_MODES: Array<{ id: SendMode; label: string }> = [
  { id: 'first', label: 'Reply First' },
  { id: 'all', label: 'Send All' },
  { id: 'random', label: 'Random' },
]

type CooldownUnit = 'seconds' | 'minutes' | 'hours' | 'days'

const COOLDOWN_UNITS: Array<{ id: CooldownUnit; label: string }> = [
  { id: 'seconds', label: 'Seconds' },
  { id: 'minutes', label: 'Minutes' },
  { id: 'hours', label: 'Hours' },
  { id: 'days', label: 'Days' },
]

const UNIT_SINGULAR: Record<CooldownUnit, string> = {
  seconds: 'second',
  minutes: 'minute',
  hours: 'hour',
  days: 'day',
}

const WEEKDAYS: Array<{ id: number; label: string }> = [
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
  { id: 0, label: 'Sun' },
]

function formatScheduleDays(days: number[]): string {
  if (days.length === 7) return 'Every day'
  if (days.length === 0) return 'No days selected'
  const ordered = WEEKDAYS.filter((d) => days.includes(d.id)).map((d) => d.label)
  return ordered.join(', ')
}

function autoGrow(el: HTMLTextAreaElement | null) {
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 132) + 'px'
}

function fmtMs(ms: number): string {
  if (ms < 1000) return `${ms} ms`
  const s = ms / 1000
  return `${Number.isInteger(s) ? s : s.toFixed(1)} s`
}

function addChip(
  raw: string,
  list: string[],
  setList: (v: string[]) => void,
  setInput: (v: string) => void
) {
  const p = normalizePhone(raw)
  if (p && !list.includes(p)) setList([...list, p])
  setInput('')
}

function removeChip(
  phone: string,
  list: string[],
  setList: (v: string[]) => void
) {
  setList(list.filter((x) => x !== phone))
}

export default function RuleForm() {
  const navigate = useNavigate()
  const [match, setMatch] = useState<MatchTab>('specific')
  const [pattern, setPattern] = useState('')
  const [modeId, setModeId] = useState<MatchModeId>('exact')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [replyTab, setReplyTab] = useState<ReplyTab>('text')
  const [texts, setTexts] = useState<string[]>([''])
  const [sendMode, setSendMode] = useState<SendMode>('first')
  const [sendSheetOpen, setSendSheetOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [delayMin, setDelayMin] = useState(1000)
  const [delayMax, setDelayMax] = useState(3000)
  const [scheduleEnabled, setScheduleEnabled] = useState(DEFAULT_SCHEDULE.enabled)
  const [scheduleDays, setScheduleDays] = useState<number[]>(DEFAULT_SCHEDULE.days)
  const [scheduleStart, setScheduleStart] = useState(DEFAULT_SCHEDULE.start)
  const [scheduleEnd, setScheduleEnd] = useState(DEFAULT_SCHEDULE.end)
  const [whitelist, setWhitelist] = useState<string[]>([])
  const [wlInput, setWlInput] = useState('')
  const [ruleBlacklist, setRuleBlacklist] = useState<string[]>([])
  const [blInput, setBlInput] = useState('')
  const [headers, setHeaders] = useState<Array<{ key: string; value: string }>>([
    { key: '', value: '' },
  ])
  const [cooldownValue, setCooldownValue] = useState(30)
  const [cooldownUnit, setCooldownUnit] = useState<CooldownUnit>('seconds')
  const [unitSheetOpen, setUnitSheetOpen] = useState(false)
  const [infoMode, setInfoMode] = useState<MatchMode | null>(null)
  const [errors, setErrors] = useState<{
    match?: boolean
    reply?: boolean
    url?: boolean
    schedule?: boolean
  }>({})
  const { id } = useParams()
  const isEdit = id !== undefined
  const [loaded, setLoaded] = useState(!id)
  const [notFound, setNotFound] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [varSheetOpen, setVarSheetOpen] = useState(false)
  const [varTab, setVarTab] = useState<'custom' | 'system'>('custom')
  const [customVars, setCustomVars] = useState<CustomVariable[]>([])
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const replyRefs = useRef<Array<HTMLTextAreaElement | null>>([])
  const replyCursorRef = useRef<{
    index: number
    start: number | null
    end: number | null
  }>({ index: 0, start: null, end: null })
  const mode = MATCH_MODES.find((m) => m.id === modeId) ?? MATCH_MODES[0]

  const systemGroups = useMemo(() => {
    const out: Array<{ name: string; items: SystemVariable[] }> = []
    for (const v of SYSTEM_VARIABLES) {
      const g = out.find((x) => x.name === v.group)
      if (g) g.items.push(v)
      else out.push({ name: v.group, items: [v] })
    }
    return out
  }, [])

  useEffect(() => {
    loadVariables().then((vars) => {
      setCustomVars(vars)
      if (vars.length === 0) setVarTab('system')
    })
  }, [])

  function rememberCursor(index: number, el: HTMLTextAreaElement) {
    replyCursorRef.current = {
      index,
      start: el.selectionStart,
      end: el.selectionEnd,
    }
  }

  function insertVariable(name: string) {
    const token = `{{${name}}}`
    const cursor = replyCursorRef.current
    const idx =
      cursor.index >= 0 && cursor.index < texts.length ? cursor.index : 0
    const curText = texts[idx] ?? ''
    const hasPos =
      cursor.start !== null &&
      cursor.end !== null &&
      cursor.start >= 0 &&
      cursor.start <= curText.length &&
      cursor.end >= cursor.start &&
      cursor.end <= curText.length
    const start = hasPos ? cursor.start! : curText.length
    const end = hasPos ? cursor.end! : curText.length
    const nextText = curText.slice(0, start) + token + curText.slice(end)
    const nextCaret = start + token.length

    setTexts((prev) => prev.map((x, j) => (j === idx ? nextText : x)))
    if (errors.reply) setErrors((prev) => ({ ...prev, reply: false }))
    replyCursorRef.current = { index: idx, start: nextCaret, end: nextCaret }
    setVarSheetOpen(false)

    requestAnimationFrame(() => {
      const el = replyRefs.current[idx]
      if (!el) return
      autoGrow(el)
      el.focus()
      el.setSelectionRange(nextCaret, nextCaret)
    })
  }

  useEffect(() => {
    if (!id) return
    loadRules().then((all) => {
      const r = all.find((x) => x.id === id)
      if (!r) {
        setNotFound(true)
        return
      }
      setMatch(r.match.type === 'all' ? 'all' : 'specific')
      setPattern(r.match.type === 'specific' ? r.match.text : '')
      setModeId(r.match.type === 'specific' ? r.match.mode : 'exact')
      setReplyTab(r.reply.type)
      setTexts(r.reply.type === 'text' && r.reply.texts.length > 0 ? r.reply.texts : [''])
      setSendMode(r.reply.sendMode)
      setUrl(r.reply.type === 'api' ? r.reply.url : '')
      setHeaders(
        r.reply.type === 'api' && r.reply.headers.length > 0
          ? r.reply.headers
          : [{ key: '', value: '' }]
      )
      setDelayMin(r.delay.minMs)
      setDelayMax(r.delay.maxMs)
      setScheduleEnabled(r.schedule?.enabled ?? DEFAULT_SCHEDULE.enabled)
      setScheduleDays(
        r.schedule?.days ? [...r.schedule.days] : [...DEFAULT_SCHEDULE.days]
      )
      setScheduleStart(r.schedule?.start ?? DEFAULT_SCHEDULE.start)
      setScheduleEnd(r.schedule?.end ?? DEFAULT_SCHEDULE.end)
      setWhitelist(r.whitelist)
      setRuleBlacklist(r.blacklist)
      setCooldownValue(r.cooldown.value)
      setCooldownUnit(r.cooldown.unit)
      setLoaded(true)
    })
  }, [id])

  useEffect(() => {
    if (match === 'specific') {
      autoGrow(textareaRef.current)
    }
  }, [match, pattern, modeId])

  async function handleSave() {
    const matchOk = match === 'all' || pattern.trim() !== ''
    const replyOk = replyTab === 'text' ? texts.every((t) => t.trim() !== '') : true
    const urlOk = replyTab === 'api' ? url.trim() !== '' : true
    const scheduleOk = !scheduleEnabled || scheduleDays.length > 0
    setErrors({
      match: !matchOk,
      reply: !replyOk,
      url: !urlOk,
      schedule: !scheduleOk,
    })
    if (!matchOk || !replyOk || !urlOk || !scheduleOk) return
    const data = {
      match:
        match === 'all'
          ? ({ type: 'all' } as const)
          : ({ type: 'specific', text: pattern.trim(), mode: modeId } as const),
      reply:
        replyTab === 'text'
          ? ({ type: 'text', texts: texts.map((t) => t.trim()), sendMode } as const)
          : ({
              type: 'api',
              url: url.trim(),
              headers: headers
                .filter((h) => h.key.trim() !== '' || h.value.trim() !== '')
                .map((h) => ({ key: h.key.trim(), value: h.value.trim() })),
              sendMode,
            } as const),
      delay: { minMs: delayMin, maxMs: delayMax },
      schedule: {
        enabled: scheduleEnabled,
        days: [...scheduleDays],
        start: scheduleStart,
        end: scheduleEnd,
      },
      whitelist: [...whitelist],
      blacklist: [...ruleBlacklist],
      cooldown: { value: cooldownValue, unit: cooldownUnit },
    }
    if (isEdit && id) {
      await updateRule(id, data)
    } else {
      const now = Date.now()
      await appendRule({
        id: `rule_${now}_${Math.random().toString(36).slice(2, 8)}`,
        createdAt: now,
        enabled: true,
        ...data,
      })
    }
    navigate('/rules')
  }

  async function doDelete() {
    if (!id) return
    setConfirmDelete(false)
    await deleteRule(id)
    navigate('/rules')
  }

  if (notFound) {
    return (
      <section className="nb-page">
        <div className="nb-backrow">
          <button
            type="button"
            className="nb-icon-btn"
            aria-label="Back to Rules"
            onClick={() => navigate('/rules')}
          >
            <ChevronLeftIcon />
          </button>
          <h2>Not found</h2>
        </div>
        <p className="nb-empty">Rule not found.</p>
      </section>
    )
  }

  if (!loaded) {
    return (
      <section className="nb-page">
        <p className="nb-empty">Loading...</p>
      </section>
    )
  }

  return (
    <section className="nb-page nb-page--flush">
      <div className="nb-backrow nb-stickybar">
        <button
          type="button"
          className="nb-icon-btn"
          aria-label="Back to Rules"
          onClick={() => navigate('/rules')}
        >
          <ChevronLeftIcon />
        </button>
        <h2>{isEdit ? 'Edit Rule' : 'New Rule'}</h2>
        <button
          type="button"
          className="nb-icon-btn nb-push-right"
          aria-label="Save rule"
          onClick={handleSave}
        >
          <CheckIcon />
        </button>
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <FunnelIcon className="nb-ico" />
          <h3>What to match</h3>
        </div>
        <div className="nb-seg" role="tablist" aria-label="Match type">
          <button
            type="button"
            role="tab"
            aria-selected={match === 'all'}
            className={match === 'all' ? 'nb-seg-btn active' : 'nb-seg-btn'}
            onClick={() => setMatch('all')}
          >
            All Messages
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={match === 'specific'}
            className={match === 'specific' ? 'nb-seg-btn active' : 'nb-seg-btn'}
            onClick={() => setMatch('specific')}
          >
            Specific Text
          </button>
        </div>
        <p className="nb-info">
          {match === 'all'
            ? 'Replies to every incoming message.'
            : mode.description}
        </p>
        {match === 'specific' && (
          <div className="nb-stack">
            <div className={errors.match ? 'nb-matchbox nb-invalid' : 'nb-matchbox'}>
            <textarea
              ref={textareaRef}
              className="nb-textarea"
              rows={1}
              placeholder="Type the text to match..."
              value={pattern}
              onChange={(e) => {
                setPattern(e.target.value)
                if (errors.match) setErrors((prev) => ({ ...prev, match: false }))
              }}
              aria-label="Text to match"
            />
            <button
              type="button"
              className="nb-mode-btn"
              aria-label="Choose match mode"
              onClick={() => setSheetOpen(true)}
            >
              {mode.title}
              <ChevronDownIcon />
            </button>
          </div>
          {errors.match && (
            <p className="nb-err" role="alert">
              Type the text to match first.
            </p>
          )}
          </div>
        )}
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <ChatBubbleLeftRightIcon className="nb-ico" />
          <h3>What to reply</h3>
          {replyTab === 'text' && (
            <button
              type="button"
              className="nb-mode-btn nb-push-right"
              aria-label="Insert variable"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setVarSheetOpen(true)}
            >
              <VariableIcon />
              Variables
            </button>
          )}
        </div>
        <div className="nb-seg" role="tablist" aria-label="Reply type">
          <button
            type="button"
            role="tab"
            aria-selected={replyTab === 'text'}
            className={replyTab === 'text' ? 'nb-seg-btn active' : 'nb-seg-btn'}
            onClick={() => setReplyTab('text')}
          >
            Text
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={replyTab === 'api'}
            className={replyTab === 'api' ? 'nb-seg-btn active' : 'nb-seg-btn'}
            onClick={() => setReplyTab('api')}
          >
            API
          </button>
        </div>
        {replyTab === 'text' ? (
          <div className="nb-stack">
            {texts.map((t, i) => (
              <div
                key={i}
                className={
                  errors.reply && t.trim() === '' ? 'nb-matchbox nb-invalid' : 'nb-matchbox'
                }
              >
                <textarea
                  ref={(el) => {
                    replyRefs.current[i] = el
                    autoGrow(el)
                  }}
                  className="nb-textarea"
                  rows={1}
                  placeholder={i === 0 ? 'Type the reply...' : 'Type another reply...'}
                  value={t}
                  onFocus={(e) => rememberCursor(i, e.currentTarget)}
                  onClick={(e) => rememberCursor(i, e.currentTarget)}
                  onKeyUp={(e) => rememberCursor(i, e.currentTarget)}
                  onSelect={(e) => rememberCursor(i, e.currentTarget)}
                  onChange={(e) => {
                    const v = e.target.value
                    setTexts((prev) => prev.map((x, j) => (j === i ? v : x)))
                    rememberCursor(i, e.target)
                    autoGrow(e.target)
                    if (errors.reply) setErrors((prev) => ({ ...prev, reply: false }))
                  }}
                  aria-label={i === 0 ? 'Primary reply text' : `Reply text ${i + 1}`}
                />
                {i === 0 ? (
                  <button
                    type="button"
                    className="nb-icon-btn sm"
                    aria-label="Add reply"
                    onClick={() => setTexts((prev) => [...prev, ''])}
                  >
                    <PlusIcon />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="nb-icon-btn danger sm"
                    aria-label={`Remove reply ${i + 1}`}
                    onClick={() => setTexts((prev) => prev.filter((_, j) => j !== i))}
                  >
                    <MinusIcon />
                  </button>
                )}
              </div>
            ))}
            {errors.reply && (
              <p className="nb-err" role="alert">
                Fill in all replies, or remove the empty ones.
              </p>
            )}
            <button
              type="button"
              className="nb-select-btn"
              aria-label="Choose send mode"
              onClick={() => setSendSheetOpen(true)}
            >
              {SEND_MODES.find((m) => m.id === sendMode)?.label}
              <ChevronDownIcon />
            </button>
          </div>
        ) : (
          <div className="nb-stack">
            <input
              className={errors.url ? 'nb-input nb-invalid' : 'nb-input'}
              type="url"
              inputMode="url"
              placeholder="https://api.example.com/reply"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value)
                if (errors.url) setErrors((prev) => ({ ...prev, url: false }))
              }}
              aria-label="API URL"
            />
            {errors.url && (
              <p className="nb-err" role="alert">
                Enter the API URL first.
              </p>
            )}
            {headers.map((h, i) => (
              <div key={i} className="nb-kv-row">
                <input
                  className="nb-input"
                  placeholder="Key"
                  value={h.key}
                  onChange={(e) => {
                    const v = e.target.value
                    setHeaders((prev) =>
                      prev.map((x, j) => (j === i ? { ...x, key: v } : x))
                    )
                  }}
                  aria-label={`Header key ${i + 1}`}
                />
                <input
                  className="nb-input"
                  placeholder="Value"
                  value={h.value}
                  onChange={(e) => {
                    const v = e.target.value
                    setHeaders((prev) =>
                      prev.map((x, j) => (j === i ? { ...x, value: v } : x))
                    )
                  }}
                  aria-label={`Header value ${i + 1}`}
                />
                <button
                  type="button"
                  className="nb-icon-btn danger"
                  aria-label={`Remove header ${i + 1}`}
                  disabled={headers.length <= 1}
                  onClick={() =>
                    setHeaders((prev) => prev.filter((_, j) => j !== i))
                  }
                >
                  <MinusIcon />
                </button>
                <button
                  type="button"
                  className="nb-icon-btn"
                  aria-label="Add header"
                  onClick={() =>
                    setHeaders((prev) => [
                      ...prev.slice(0, i + 1),
                      { key: '', value: '' },
                      ...prev.slice(i + 1),
                    ])
                  }
                >
                  <PlusIcon />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <ClockIcon className="nb-ico" />
          <h3>Delay Before Reply</h3>
        </div>
        <div className="nb-stack">
          <div className="nb-delay-row">
            <span className="nb-delay-label">Min</span>
            <input
              type="range"
              className="nb-slider"
              min={500}
              max={10000}
              step={500}
              value={delayMin}
              onChange={(e) => {
                const v = Number(e.target.value)
                setDelayMin(v)
                if (v > delayMax) setDelayMax(v)
              }}
              aria-label="Minimum delay"
            />
            <span className="nb-badge">{fmtMs(delayMin)}</span>
          </div>
          <div className="nb-delay-row">
            <span className="nb-delay-label">Max</span>
            <input
              type="range"
              className="nb-slider"
              min={500}
              max={10000}
              step={500}
              value={delayMax}
              onChange={(e) => {
                const v = Number(e.target.value)
                setDelayMax(v)
                if (v < delayMin) setDelayMin(v)
              }}
              aria-label="Maximum delay"
            />
            <span className="nb-badge">{fmtMs(delayMax)}</span>
          </div>
          <p className="nb-info">
            {delayMin === delayMax
              ? `Send reply after ${fmtMs(delayMin)}.`
              : `Send reply randomly between ${fmtMs(delayMin)} and ${fmtMs(delayMax)}.`}
          </p>
        </div>
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <CalendarDaysIcon className="nb-ico" />
          <h3>Schedule</h3>
          <button
            type="button"
            role="switch"
            aria-checked={scheduleEnabled}
            aria-label="Enable active schedule"
            className={
              scheduleEnabled
                ? 'nb-toggle sm on nb-push-right'
                : 'nb-toggle sm nb-push-right'
            }
            onClick={() => {
              setScheduleEnabled((v) => !v)
              if (errors.schedule) setErrors((prev) => ({ ...prev, schedule: false }))
            }}
          >
            <span className="nb-knob" />
          </button>
        </div>
        {!scheduleEnabled ? (
          <p className="nb-info">Always active (24/7).</p>
        ) : (
          <div className="nb-stack">
            <div className="nb-days-grid" role="group" aria-label="Active days">
              {WEEKDAYS.map((d) => {
                const active = scheduleDays.includes(d.id)
                return (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={active}
                    className={active ? 'nb-day-btn active' : 'nb-day-btn'}
                    onClick={() => {
                      setScheduleDays((prev) =>
                        prev.includes(d.id)
                          ? prev.filter((x) => x !== d.id)
                          : [...prev, d.id]
                      )
                      if (errors.schedule) {
                        setErrors((prev) => ({ ...prev, schedule: false }))
                      }
                    }}
                  >
                    {d.label}
                  </button>
                )
              })}
            </div>
            {errors.schedule && (
              <p className="nb-err" role="alert">
                Select at least one active day.
              </p>
            )}
            <div className="nb-kv-row">
              <label className="nb-time-col">
                <span className="nb-time-label">Start</span>
                <input
                  type="time"
                  className="nb-input"
                  value={scheduleStart}
                  onChange={(e) => setScheduleStart(e.target.value)}
                  aria-label="Schedule start time"
                />
              </label>
              <label className="nb-time-col">
                <span className="nb-time-label">End</span>
                <input
                  type="time"
                  className="nb-input"
                  value={scheduleEnd}
                  onChange={(e) => setScheduleEnd(e.target.value)}
                  aria-label="Schedule end time"
                />
              </label>
            </div>
            <div className="nb-alert">
              <InformationCircleIcon />
              <span>
                {scheduleDays.length === 0
                  ? 'Rule will never trigger until at least one day is selected.'
                  : scheduleStart === scheduleEnd
                    ? `Active 24 hours on ${formatScheduleDays(scheduleDays)}.`
                    : scheduleStart > scheduleEnd
                      ? `Active overnight (${scheduleStart}–${scheduleEnd} next day) on ${formatScheduleDays(scheduleDays)}.`
                      : `Active ${scheduleStart}–${scheduleEnd} on ${formatScheduleDays(scheduleDays)}.`}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <ShieldCheckIcon className="nb-ico" />
          <h3>Whitelist</h3>
        </div>
        {whitelist.length === 0 ? (
          <p className="nb-info">Empty — replies to all senders.</p>
        ) : (
          <div className="nb-chips">
            {whitelist.map((p) => (
              <span key={p} className="nb-chip">
                {p}
                <button
                  type="button"
                  className="nb-chip-x"
                  aria-label={`Remove ${p} from whitelist`}
                  onClick={() => removeChip(p, whitelist, setWhitelist)}
                >
                  <XMarkIcon />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="nb-addrow">
          <input
            className="nb-input"
            placeholder="62812xxxxxxx"
            value={wlInput}
            onChange={(e) => setWlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addChip(wlInput, whitelist, setWhitelist, setWlInput)
            }}
            aria-label="Add to whitelist"
          />
          <button
            type="button"
            className="nb-icon-btn"
            aria-label="Add to whitelist"
            onClick={() => addChip(wlInput, whitelist, setWhitelist, setWlInput)}
          >
            <PlusIcon />
          </button>
        </div>
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <NoSymbolIcon className="nb-ico" />
          <h3>Blacklist</h3>
        </div>
        {ruleBlacklist.length === 0 ? (
          <p className="nb-info">No senders blocked.</p>
        ) : (
          <div className="nb-chips">
            {ruleBlacklist.map((p) => (
              <span key={p} className="nb-chip">
                {p}
                <button
                  type="button"
                  className="nb-chip-x"
                  aria-label={`Remove ${p} from blacklist`}
                  onClick={() => removeChip(p, ruleBlacklist, setRuleBlacklist)}
                >
                  <XMarkIcon />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="nb-addrow">
          <input
            className="nb-input"
            placeholder="62812xxxxxxx"
            value={blInput}
            onChange={(e) => setBlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addChip(blInput, ruleBlacklist, setRuleBlacklist, setBlInput)
            }}
            aria-label="Add to blacklist"
          />
          <button
            type="button"
            className="nb-icon-btn"
            aria-label="Add to blacklist"
            onClick={() => addChip(blInput, ruleBlacklist, setRuleBlacklist, setBlInput)}
          >
            <PlusIcon />
          </button>
        </div>
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <PauseIcon className="nb-ico" />
          <h3>Cooldown</h3>
        </div>
        <p className="nb-info">
          Prevents repeated replies in a short time. Countdown starts after bot replies.
        </p>
        <div className="nb-stack">
          <div className="nb-kv-row">
            <input
              className="nb-input"
              type="number"
              min={0}
              value={cooldownValue}
              onChange={(e) =>
                setCooldownValue(Math.max(0, Math.floor(Number(e.target.value) || 0)))
              }
              aria-label="Cooldown amount"
            />
            <button
              type="button"
              className="nb-select-btn nb-unit-btn"
              aria-label="Choose cooldown unit"
              onClick={() => setUnitSheetOpen(true)}
            >
              {COOLDOWN_UNITS.find((u) => u.id === cooldownUnit)?.label}
              <ChevronDownIcon />
            </button>
          </div>
          <div className="nb-alert">
            <InformationCircleIcon />
            <span>
              Won&apos;t reply for {cooldownValue}{' '}
              {cooldownValue === 1 ? UNIT_SINGULAR[cooldownUnit] : cooldownUnit} since
              last reply.
            </span>
          </div>
        </div>
      </div>

      {isEdit && (
        <div className="nb-card nb-danger">
          <div className="nb-card-head">
            <ExclamationTriangleIcon className="nb-ico nb-danger-text" />
            <h3 className="nb-danger-text">Danger Zone</h3>
          </div>
          <p className="nb-info">Deleting a rule cannot be undone.</p>
          <button
            type="button"
            className="nb-btn danger"
            onClick={() => setConfirmDelete(true)}
          >
            Delete This Rule
          </button>
        </div>
      )}

      {confirmDelete && (
        <ConfirmModal
          title="Delete rule?"
          message="This rule will be permanently removed."
          confirmLabel="Delete"
          onConfirm={() => void doDelete()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}

      {sheetOpen && (
        <BottomSheet title="Match Mode" onClose={() => setSheetOpen(false)}>
          {MATCH_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={
                m.id === modeId ? 'nb-sheet-item active' : 'nb-sheet-item'
              }
              onClick={() => {
                setModeId(m.id)
                setSheetOpen(false)
              }}
            >
              <span className="nb-sheet-t">
                <span>{m.subtitle}</span>
                <span className="nb-sheet-acts">
                  {m.id === modeId && <CheckIcon />}
                  <button
                    type="button"
                    className="nb-sheet-info"
                    aria-label={`About ${m.subtitle}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setInfoMode(m)
                    }}
                  >
                    <InformationCircleIcon />
                  </button>
                </span>
              </span>
              <span className="nb-sheet-d">{m.description}</span>
            </button>
          ))}
        </BottomSheet>
      )}
      {sendSheetOpen && (
        <BottomSheet title="Send Mode" onClose={() => setSendSheetOpen(false)}>
          {SEND_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={m.id === sendMode ? 'nb-sheet-item active' : 'nb-sheet-item'}
              onClick={() => {
                setSendMode(m.id)
                setSendSheetOpen(false)
              }}
            >
              <span className="nb-sheet-t">
                {m.label}
                {m.id === sendMode && <CheckIcon />}
              </span>
            </button>
          ))}
        </BottomSheet>
      )}

      {unitSheetOpen && (
        <BottomSheet title="Cooldown Unit" onClose={() => setUnitSheetOpen(false)}>
          {COOLDOWN_UNITS.map((u) => (
            <button
              key={u.id}
              type="button"
              className={u.id === cooldownUnit ? 'nb-sheet-item active' : 'nb-sheet-item'}
              onClick={() => {
                setCooldownUnit(u.id)
                setUnitSheetOpen(false)
              }}
            >
              <span className="nb-sheet-t">
                {u.label}
                {u.id === cooldownUnit && <CheckIcon />}
              </span>
            </button>
          ))}
        </BottomSheet>
      )}

      {varSheetOpen && (
        <BottomSheet
          title="Insert Variable"
          onClose={() => setVarSheetOpen(false)}
          header={
            <div className="nb-seg" role="tablist" aria-label="Variable type">
              <button
                type="button"
                role="tab"
                aria-selected={varTab === 'custom'}
                className={varTab === 'custom' ? 'nb-seg-btn active' : 'nb-seg-btn'}
                onClick={() => setVarTab('custom')}
              >
                Custom ({customVars.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={varTab === 'system'}
                className={varTab === 'system' ? 'nb-seg-btn active' : 'nb-seg-btn'}
                onClick={() => setVarTab('system')}
              >
                System
              </button>
            </div>
          }
        >
          {varTab === 'custom' ? (
            customVars.length === 0 ? (
              <p className="nb-empty">No custom variables yet.</p>
            ) : (
              customVars.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className="nb-sheet-item"
                  onClick={() => insertVariable(v.name)}
                >
                  <span className="nb-sheet-t">
                    <span>{`{{${v.name}}}`}</span>
                  </span>
                  <span className="nb-sheet-d nb-var-val">{v.value}</span>
                </button>
              ))
            )
          ) : (
            systemGroups.map((g) => (
              <Fragment key={g.name}>
                <div className="nb-var-group-title">{g.name}</div>
                {g.items.map((v) => (
                  <button
                    key={v.name}
                    type="button"
                    className="nb-sheet-item"
                    onClick={() => insertVariable(v.sample ?? v.name)}
                  >
                    <span className="nb-sheet-t">
                      <span>{`{{${v.name}}}`}</span>
                      <span className="nb-sheet-meta">
                        {resolveSystemVariable(v.sample ?? v.name) ?? v.example}
                      </span>
                    </span>
                    <span className="nb-sheet-d">{v.description}</span>
                  </button>
                ))}
              </Fragment>
            ))
          )}
        </BottomSheet>
      )}

      {infoMode && (
        <InfoModal
          title={infoMode.subtitle}
          body={infoMode.fullDescription}
          examples={
            infoMode.examples && infoMode.examples.length > 0
              ? infoMode.examples.map((ex) => (
                  <li key={ex.pattern}>
                    <code>{ex.pattern}</code>{' '}
                    <span>{ex.meaning}</span>
                  </li>
                ))
              : undefined
          }
          onClose={() => setInfoMode(null)}
        />
      )}
    </section>
  )
}
