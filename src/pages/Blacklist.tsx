import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  ChevronLeftIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'
import {
  loadBlacklist,
  parseBulk,
  saveBlacklist,
  type BlacklistEntry,
} from '../storage/blacklist.ts'
import ConfirmModal from '../components/ConfirmModal.tsx'

function fmtDate(ts: number): string {
  try {
    return new Date(ts).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export default function Blacklist() {
  const navigate = useNavigate()
  const [entries, setEntries] = useState<BlacklistEntry[] | null>(null)
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [bulk, setBulk] = useState('')
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)

  useEffect(() => {
    loadBlacklist().then(setEntries)
  }, [])

  const list = useMemo(() => entries ?? [], [entries])
  const q = query.trim()
  const filtered = useMemo(
    () => (q ? list.filter((e) => e.phone.includes(q)) : list),
    [list, q]
  )

  async function persist(next: BlacklistEntry[]) {
    setEntries(next)
    await saveBlacklist(next)
  }

  async function remove(phone: string) {
    await persist(list.filter((e) => e.phone !== phone))
  }

  async function saveBulk() {
    const existing = new Set(list.map((e) => e.phone))
    const fresh = parseBulk(bulk).filter((p) => !existing.has(p))
    if (fresh.length === 0) {
      setAdding(false)
      setBulk('')
      return
    }
    const now = Date.now()
    await persist([
      ...fresh.map((phone, i) => ({ phone, createdAt: now + i })),
      ...list,
    ])
    setBulk('')
    setAdding(false)
  }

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
        <h2>Blacklist</h2>
        <span className="nb-badge nb-count">
          {q ? `${filtered.length}/${list.length}` : `${list.length} numbers`}
        </span>
      </div>

      <div className="nb-addrow">
        <div className="nb-search">
          <MagnifyingGlassIcon />
          <input
            type="text"
            placeholder="Search number..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search blacklist"
          />
        </div>
        <button
          type="button"
          className="nb-icon-btn"
          aria-label="Add blacklist"
          onClick={() => setAdding(true)}
        >
          <PlusIcon />
        </button>
      </div>

      {adding && (
        <div className="nb-card">
          <p className="nb-info">One number per line.</p>
          <textarea
            className="nb-textarea"
            rows={4}
            placeholder={'62812xxxxxxx\n62813xxxxxxx'}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            aria-label="Bulk blacklist numbers"
          />
          <div className="nb-duo">
            <button type="button" className="nb-btn primary" onClick={saveBulk}>
              Save
            </button>
            <button
              type="button"
              className="nb-btn"
              onClick={() => {
                setAdding(false)
                setBulk('')
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="nb-empty">
          {list.length === 0 ? 'No blocked numbers yet.' : 'No match found.'}
        </p>
      ) : (
        <ul className="nb-list">
          {filtered.map((e) => (
            <li key={e.phone} className="nb-list-row">
              <div>
                <div className="nb-list-main">{e.phone}</div>
                <div className="nb-list-sub">{fmtDate(e.createdAt)}</div>
              </div>
              <button
                type="button"
                className="nb-icon-btn danger"
                aria-label={`Delete ${e.phone}`}
                onClick={() => setPendingDelete(e.phone)}
              >
                <TrashIcon />
              </button>
            </li>
          ))}
        </ul>
      )}

      {pendingDelete && (
        <ConfirmModal
          title="Delete number?"
          message={`"${pendingDelete}" will be removed from the blacklist.`}
          onConfirm={() => {
            const phone = pendingDelete
            setPendingDelete(null)
            void remove(phone)
          }}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </section>
  )
}
