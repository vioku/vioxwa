import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ChevronLeftIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline'
import ConfirmModal from '../components/ConfirmModal.tsx'
import { resolveSystemVariable } from '../engine/systemVars.ts'
import {
  loadVariables,
  normalizeVariableName,
  saveVariables,
  SYSTEM_VARIABLES,
  type CustomVariable,
  type SystemVariable,
} from '../storage/variables.ts'

function isValidKind(v: string | undefined): v is 'system' | 'custom' {
  return v === 'system' || v === 'custom'
}

function VariableForm({
  initial,
  existingNames,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: { name: string; value: string }
  existingNames: string[]
  submitLabel: string
  onSubmit: (data: { name: string; value: string }) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(initial.name)
  const [value, setValue] = useState(initial.value)
  const [error, setError] = useState('')

  function submit() {
    const n = normalizeVariableName(name)
    if (!n) return setError('Name is required.')
    if (!/^[a-z0-9_]+$/.test(n))
      return setError('Use letters, numbers and underscore only.')
    if (existingNames.includes(n)) return setError('Name already exists.')
    const v = value.trim()
    if (!v) return setError('Value is required.')
    onSubmit({ name: n, value: v })
  }

  return (
    <div className="nb-card">
      <div className="nb-stack">
        <input
          className="nb-input"
          placeholder="Name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            if (error) setError('')
          }}
          aria-label="Variable name"
        />
        <textarea
          className="nb-textarea nb-var-textarea"
          rows={2}
          placeholder="Value (supports multiple lines)"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            if (error) setError('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              submit()
            }
          }}
          aria-label="Variable value"
        />
        {error && (
          <p className="nb-err" role="alert">
            {error}
          </p>
        )}
        <div className="nb-duo">
          <button type="button" className="nb-btn primary" onClick={submit}>
            {submitLabel}
          </button>
          <button type="button" className="nb-btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Variables() {
  const navigate = useNavigate()
  const { kind } = useParams()
  const [items, setItems] = useState<CustomVariable[]>([])
  const [loaded, setLoaded] = useState(false)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current)
    }
  }, [])

  function fallbackCopy(text: string) {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    try {
      document.execCommand('copy')
    } catch {
      // abaikan
    }
    ta.remove()
  }

  function copyToken(key: string, token: string) {
    const done = () => {
      setCopiedKey(key)
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur))
        copyTimerRef.current = null
      }, 1500)
    }

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(token).then(done, () => {
        fallbackCopy(token)
        done()
      })
    } else {
      fallbackCopy(token)
      done()
    }
  }

  useEffect(() => {
    loadVariables().then((v) => {
      setItems(v)
      setLoaded(true)
    })
  }, [])

  const systemGroups = useMemo(() => {
    const out: Array<{ name: string; items: SystemVariable[] }> = []
    for (const v of SYSTEM_VARIABLES) {
      const g = out.find((x) => x.name === v.group)
      if (g) g.items.push(v)
      else out.push({ name: v.group, items: [v] })
    }
    return out
  }, [])

  if (!isValidKind(kind)) {
    return (
      <section className="nb-page">
        <div className="nb-backrow">
          <button
            type="button"
            className="nb-icon-btn"
            aria-label="Back to Settings"
            onClick={() => navigate('/settings')}
          >
            <ChevronLeftIcon />
          </button>
          <h2>Not found</h2>
        </div>
        <p className="nb-empty">Unknown variables page.</p>
      </section>
    )
  }

  const isCustom = kind === 'custom'

  async function persist(next: CustomVariable[]) {
    setItems(next)
    await saveVariables(next)
  }

  function closeForm() {
    setAdding(false)
    setEditingId(null)
  }

  async function doDelete(id: string) {
    setPendingDelete(null)
    await persist(items.filter((v) => v.id !== id))
  }

  return (
    <section className="nb-page nb-page--flush">
      <div className="nb-backrow nb-stickybar">
        <button
          type="button"
          className="nb-icon-btn"
          aria-label="Back to Settings"
          onClick={() => navigate('/settings')}
        >
          <ChevronLeftIcon />
        </button>
        <div>
          <h2>{isCustom ? 'Custom Variables' : 'System Variables'}</h2>
          {!isCustom && (
            <p className="nb-subtitle">System variables are read-only and always available.</p>
          )}
        </div>
        {isCustom && loaded && <span className="nb-badge">{items.length}</span>}
      </div>

      {!isCustom &&
        systemGroups.map((g) => (
          <Fragment key={g.name}>
            <div className="nb-day">{g.name}</div>
            <ul className="nb-list">
              {g.items.map((v) => (
                <li key={v.name} className="nb-list-row">
                  <div>
                    <div className="nb-var-head">
                      <button
                        type="button"
                        className="nb-copy-name"
                        title={`Copy {{${v.name}}}`}
                        onClick={() => copyToken(`sys:${v.name}`, `{{${v.name}}}`)}
                      >
                        {`{{${v.name}}}`}
                      </button>
                      {copiedKey === `sys:${v.name}` && (
                        <span className="nb-copied-tag" role="status">
                          Copied
                        </span>
                      )}
                    </div>
                    <div className="nb-list-sub">{v.description}</div>
                    {v.sample && (
                      <div className="nb-exres">
                        <div>
                          <span className="nb-exkey">ex:</span> <code>{`{{${v.sample}}}`}</code>
                        </div>
                        <div>
                          <span className="nb-exkey">res:</span>{' '}
                          <span>{resolveSystemVariable(v.sample) ?? v.example}</span>
                        </div>
                      </div>
                    )}
                  </div>
                  {!v.sample && (
                    <span className="nb-list-side">
                      {resolveSystemVariable(v.name) ?? v.example}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Fragment>
        ))}

      {isCustom && (
        <>
          {!loaded ? (
            <p className="nb-empty">Loading...</p>
          ) : items.length === 0 && !adding ? (
            <p className="nb-empty">No custom variables yet.</p>
          ) : (
            <ul className="nb-list">
              {items.map((v) =>
                editingId === v.id ? (
                  <li key={v.id}>
                    <VariableForm
                      key={v.id}
                      initial={{ name: v.name, value: v.value }}
                      existingNames={items.filter((x) => x.id !== v.id).map((x) => x.name)}
                      submitLabel="Save Changes"
                      onCancel={closeForm}
                      onSubmit={({ name, value }) => {
                        void persist(
                          items.map((x) => (x.id === v.id ? { ...x, name, value } : x))
                        )
                        closeForm()
                      }}
                    />
                  </li>
                ) : (
                  <li
                    key={v.id}
                    className="nb-list-row nb-clickable"
                    role="button"
                    tabIndex={0}
                    aria-label={`Edit variable ${v.name}`}
                    onClick={() => {
                      setAdding(false)
                      setEditingId(v.id)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setAdding(false)
                        setEditingId(v.id)
                      }
                    }}
                  >
                    <div>
                      <div className="nb-var-head">
                        <button
                          type="button"
                          className="nb-copy-name"
                          title={`Copy {{${v.name}}}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            copyToken(`custom:${v.id}`, `{{${v.name}}}`)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.stopPropagation()
                            }
                          }}
                        >
                          {`{{${v.name}}}`}
                        </button>
                        {copiedKey === `custom:${v.id}` && (
                          <span className="nb-copied-tag" role="status">
                            Copied
                          </span>
                        )}
                      </div>
                      <div className="nb-list-sub nb-var-val">{v.value}</div>
                    </div>
                    <button
                      type="button"
                      className="nb-icon-btn danger"
                      aria-label={`Delete variable ${v.name}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        setPendingDelete(v.id)
                      }}
                    >
                      <TrashIcon />
                    </button>
                  </li>
                )
              )}
            </ul>
          )}

          {adding ? (
            <VariableForm
              key="new"
              initial={{ name: '', value: '' }}
              existingNames={items.map((v) => v.name)}
              submitLabel="Add Variable"
              onCancel={closeForm}
              onSubmit={({ name, value }) => {
                const now = Date.now()
                void persist([
                  {
                    id: `var_${now}_${Math.random().toString(36).slice(2, 8)}`,
                    name,
                    value,
                    createdAt: now,
                  },
                  ...items,
                ])
                closeForm()
              }}
            />
          ) : (
            !editingId && (
              <button
                type="button"
                className="nb-btn"
                onClick={() => {
                  setEditingId(null)
                  setAdding(true)
                }}
              >
                <PlusIcon />
                Add Variable
              </button>
            )
          )}

          {pendingDelete && (
            <ConfirmModal
              title="Delete variable?"
              message="This variable will be permanently removed."
              confirmLabel="Delete"
              onConfirm={() => void doDelete(pendingDelete)}
              onCancel={() => setPendingDelete(null)}
            />
          )}
        </>
      )}
    </section>
  )
}
