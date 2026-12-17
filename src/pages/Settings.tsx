import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  AdjustmentsHorizontalIcon,
  ArrowDownTrayIcon,
  ArrowPathIcon,
  ArrowUpTrayIcon,
  ClockIcon,
  DocumentArrowUpIcon,
  NoSymbolIcon,
  VariableIcon,
} from '@heroicons/react/24/outline'
import BottomSheet from '../components/BottomSheet.tsx'
import ConfirmModal from '../components/ConfirmModal.tsx'
import { loadActivity } from '../storage/activity.ts'
import {
  ALL_BACKUP_SECTIONS,
  applyBackup,
  buildBackup,
  parseBackup,
  type BackupFile,
  type BackupSection,
  type ImportMode,
} from '../storage/backup.ts'
import { loadBlacklist } from '../storage/blacklist.ts'
import { DEFAULT_CONFIG, loadConfig, saveConfig } from '../storage/config.ts'
import { clearCooldowns, loadCooldowns } from '../storage/cooldown.ts'
import { loadRules } from '../storage/rules.ts'
import { loadVariables } from '../storage/variables.ts'

const SECTION_LABEL: Record<BackupSection, string> = {
  config: 'Settings',
  rules: 'Rules',
  blacklist: 'Blacklist',
  variables: 'Custom Variables',
  activity: 'Activity',
  cooldowns: 'Cooldowns',
}

interface Counts {
  rules: number;
  blacklist: number;
  variables: number;
  activity: number;
  cooldowns: number;
}

function sectionMeta(section: BackupSection, counts: Counts): string {
  switch (section) {
    case 'config':
      return 'Enabled & delay'
    case 'rules':
      return `${counts.rules}`
    case 'blacklist':
      return `${counts.blacklist}`
    case 'variables':
      return `${counts.variables}`
    case 'activity':
      return `${counts.activity} chats`
    case 'cooldowns':
      return `${counts.cooldowns}`
  }
}

function backupCounts(backup: BackupFile): Counts {
  return {
    rules: backup.data.rules?.length ?? 0,
    blacklist: backup.data.blacklist?.length ?? 0,
    variables: backup.data.variables?.length ?? 0,
    activity: backup.data.activity?.length ?? 0,
    cooldowns: backup.data.cooldowns ? Object.keys(backup.data.cooldowns).length : 0,
  }
}

function downloadJson(filename: string, obj: unknown) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Settings() {
  const navigate = useNavigate()
  const [delay, setDelay] = useState(DEFAULT_CONFIG.delaySec)
  const [similarity, setSimilarity] = useState(DEFAULT_CONFIG.similarityConfidence)
  const [counts, setCounts] = useState<Counts>({
    rules: 0,
    blacklist: 0,
    variables: 0,
    activity: 0,
    cooldowns: 0,
  })
  const [confirmReset, setConfirmReset] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  // Export sheet state
  const [exportOpen, setExportOpen] = useState(false)
  const [exportSelected, setExportSelected] = useState<BackupSection[]>([
    ...ALL_BACKUP_SECTIONS,
  ])

  // Import sheet state
  const [importOpen, setImportOpen] = useState(false)
  const [importFileName, setImportFileName] = useState('')
  const [importError, setImportError] = useState<string | null>(null)
  const [parsedBackup, setParsedBackup] = useState<BackupFile | null>(null)
  const [availableSections, setAvailableSections] = useState<BackupSection[]>([])
  const [importSelected, setImportSelected] = useState<BackupSection[]>([])
  const [importMode, setImportMode] = useState<ImportMode>('replace')
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function fetchSnapshot() {
    const [cfg, rules, bl, vars, act, cd] = await Promise.all([
      loadConfig(),
      loadRules(),
      loadBlacklist(),
      loadVariables(),
      loadActivity(),
      loadCooldowns(),
    ])
    return {
      delaySec: cfg.delaySec,
      similarityConfidence: cfg.similarityConfidence,
      counts: {
        rules: rules.length,
        blacklist: bl.length,
        variables: vars.length,
        activity: act.length,
        cooldowns: Object.keys(cd).length,
      },
    }
  }

  async function refreshAll() {
    const snap = await fetchSnapshot()
    setDelay(snap.delaySec)
    setSimilarity(snap.similarityConfidence)
    setCounts(snap.counts)
  }

  useEffect(() => {
    let alive = true
    void Promise.all([
      loadConfig(),
      loadRules(),
      loadBlacklist(),
      loadVariables(),
      loadActivity(),
      loadCooldowns(),
    ]).then(([cfg, rules, bl, vars, act, cd]) => {
      if (!alive) return
      setDelay(cfg.delaySec)
      setSimilarity(cfg.similarityConfidence)
      setCounts({
        rules: rules.length,
        blacklist: bl.length,
        variables: vars.length,
        activity: act.length,
        cooldowns: Object.keys(cd).length,
      })
    })
    return () => {
      alive = false
    }
  }, [])

  function showNotice(msg: string) {
    setNotice(msg)
    setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur))
    }, 3000)
  }

  async function doResetCooldowns() {
    setConfirmReset(false)
    await clearCooldowns()
    setCounts((c) => ({ ...c, cooldowns: 0 }))
    showNotice('All cooldowns cleared.')
  }

  function toggleSection(
    section: BackupSection,
    list: BackupSection[],
    setList: (next: BackupSection[]) => void
  ) {
    if (list.includes(section)) {
      setList(list.filter((s) => s !== section))
    } else {
      setList([...list, section])
    }
  }

  function openExport() {
    setExportSelected([...ALL_BACKUP_SECTIONS])
    setExportOpen(true)
  }

  async function doExport() {
    if (exportSelected.length === 0) return
    const backup = await buildBackup(exportSelected)
    const stamp = new Date().toISOString().slice(0, 10)
    downloadJson(`vioxwa-backup-${stamp}.json`, backup)
    setExportOpen(false)
    showNotice(`Exported ${exportSelected.length} section(s).`)
  }

  function openImport() {
    setImportFileName('')
    setImportError(null)
    setParsedBackup(null)
    setAvailableSections([])
    setImportSelected([])
    setImportMode('replace')
    setImportOpen(true)
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setImportFileName(file.name)
    try {
      const text = await file.text()
      const res = parseBackup(text)
      if (!res.ok) {
        setParsedBackup(null)
        setAvailableSections([])
        setImportSelected([])
        setImportError(res.error)
        return
      }
      setImportError(null)
      setParsedBackup(res.backup)
      setAvailableSections(res.availableSections)
      setImportSelected([...res.availableSections])
    } catch {
      setParsedBackup(null)
      setAvailableSections([])
      setImportSelected([])
      setImportError('Failed to read selected file.')
    }
  }

  async function doImport() {
    if (!parsedBackup || importSelected.length === 0) return
    await applyBackup(parsedBackup, importSelected, importMode)
    await refreshAll()
    setImportOpen(false)
    showNotice(`Imported ${importSelected.length} section(s) (${importMode}).`)
  }

  const parsedCounts = parsedBackup ? backupCounts(parsedBackup) : null

  return (
    <section className="nb-page">
      <div className="nb-card">
        <div className="nb-card-head">
          <NoSymbolIcon className="nb-ico" />
          <h3>Blacklist</h3>
        </div>
        <button
          type="button"
          className="nb-btn"
          onClick={() => navigate('/blacklist')}
        >
          Open Blacklist ({counts.blacklist})
        </button>
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <VariableIcon className="nb-ico" />
          <h3>Variables</h3>
        </div>
        <div className="nb-duo">
          <button
            type="button"
            className="nb-btn"
            onClick={() => navigate('/settings/variables/system')}
          >
            System
          </button>
          <button
            type="button"
            className="nb-btn"
            onClick={() => navigate('/settings/variables/custom')}
          >
            Custom ({counts.variables})
          </button>
        </div>
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <ClockIcon className="nb-ico" />
          <h3>Delay Between Chats</h3>
        </div>
        <div className="nb-delay-row">
          <input
            type="range"
            className="nb-slider"
            min={1}
            max={10}
            step={1}
            value={delay}
            onChange={(e) => {
              const v = Number(e.target.value)
              setDelay(v)
              void saveConfig({ delaySec: v })
            }}
            aria-label="Delay between chats"
          />
          <span className="nb-badge">{delay}s</span>
        </div>
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <AdjustmentsHorizontalIcon className="nb-ico" />
          <h3>Similarity Threshold</h3>
        </div>
        <p className="nb-info">
          Minimum match score for Similarity mode. Higher is stricter.
        </p>
        <div className="nb-delay-row">
          <input
            type="range"
            className="nb-slider"
            min={0}
            max={100}
            step={5}
            value={similarity}
            onChange={(e) => {
              const v = Number(e.target.value)
              setSimilarity(v)
              void saveConfig({ similarityConfidence: v })
            }}
            aria-label="Similarity threshold"
          />
          <span className="nb-badge">{similarity}%</span>
        </div>
      </div>

      <div className="nb-card">
        <div className="nb-card-head">
          <ArrowPathIcon className="nb-ico" />
          <h3>Tracker Data</h3>
        </div>
        <p className="nb-info">
          Resets all per-contact cooldown ({counts.cooldowns} active)
        </p>
        <button
          type="button"
          className="nb-btn danger"
          onClick={() => setConfirmReset(true)}
        >
          Reset All Cooldowns
        </button>
      </div>

      <div className="nb-duo">
        <button type="button" className="nb-btn" onClick={openExport}>
          <ArrowDownTrayIcon />
          Export
        </button>
        <button type="button" className="nb-btn" onClick={openImport}>
          <ArrowUpTrayIcon />
          Import
        </button>
      </div>

      {notice && (
        <div className="nb-alert" role="status">
          <span>{notice}</span>
        </div>
      )}

      {confirmReset && (
        <ConfirmModal
          title="Reset all cooldowns?"
          message="All per-contact cooldown timers will be cleared immediately."
          confirmLabel="Reset"
          onConfirm={() => void doResetCooldowns()}
          onCancel={() => setConfirmReset(false)}
        />
      )}

      {exportOpen && (
        <BottomSheet title="Export Backup" onClose={() => setExportOpen(false)}>
          <div className="nb-stack">
            <p className="nb-info">Choose what to include in the backup file.</p>
            <div className="nb-check-list">
              {ALL_BACKUP_SECTIONS.map((sec) => {
                const checked = exportSelected.includes(sec)
                return (
                  <label key={sec} className="nb-check-row">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        toggleSection(sec, exportSelected, setExportSelected)
                      }
                    />
                    <span className="nb-check-label">{SECTION_LABEL[sec]}</span>
                    <span className="nb-check-meta">
                      {sectionMeta(sec, counts)}
                    </span>
                  </label>
                )
              })}
            </div>
            <button
              type="button"
              className="nb-btn primary"
              disabled={exportSelected.length === 0}
              onClick={() => void doExport()}
            >
              <ArrowDownTrayIcon />
              Export JSON ({exportSelected.length})
            </button>
          </div>
        </BottomSheet>
      )}

      {importOpen && (
        <BottomSheet title="Import Backup" onClose={() => setImportOpen(false)}>
          <div className="nb-stack">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="nb-file-hidden"
              onChange={(e) => void handleFileChange(e)}
            />
            <button
              type="button"
              className="nb-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <DocumentArrowUpIcon />
              {importFileName || 'Choose JSON File'}
            </button>

            {importError && (
              <p className="nb-err" role="alert">
                {importError}
              </p>
            )}

            {parsedBackup && parsedCounts && (
              <>
                <p className="nb-info">
                  Valid backup. Choose what to import:
                </p>
                <div className="nb-check-list">
                  {availableSections.map((sec) => {
                    const checked = importSelected.includes(sec)
                    return (
                      <label key={sec} className="nb-check-row">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleSection(sec, importSelected, setImportSelected)
                          }
                        />
                        <span className="nb-check-label">
                          {SECTION_LABEL[sec]}
                        </span>
                        <span className="nb-check-meta">
                          {sectionMeta(sec, parsedCounts)}
                        </span>
                      </label>
                    )
                  })}
                </div>

                <div className="nb-seg" role="tablist" aria-label="Import mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={importMode === 'replace'}
                    className={
                      importMode === 'replace' ? 'nb-seg-btn active' : 'nb-seg-btn'
                    }
                    onClick={() => setImportMode('replace')}
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={importMode === 'merge'}
                    className={
                      importMode === 'merge' ? 'nb-seg-btn active' : 'nb-seg-btn'
                    }
                    onClick={() => setImportMode('merge')}
                  >
                    Merge
                  </button>
                </div>
                <p className="nb-info">
                  {importMode === 'replace'
                    ? 'Overwrites existing data in selected sections.'
                    : 'Keeps existing items and merges new ones without duplicates.'}
                </p>

                <button
                  type="button"
                  className="nb-btn primary"
                  disabled={importSelected.length === 0}
                  onClick={() => void doImport()}
                >
                  <ArrowUpTrayIcon />
                  Import Selected ({importSelected.length})
                </button>
              </>
            )}
          </div>
        </BottomSheet>
      )}
    </section>
  )
}
