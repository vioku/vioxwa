import { useCallback, useEffect, useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import Header from './components/Header.tsx'
import Tabs from './components/Tabs.tsx'
import Rules from './pages/Rules.tsx'
import RuleForm from './pages/RuleForm.tsx'
import Activity from './pages/Activity.tsx'
import ActivityDetail from './pages/ActivityDetail.tsx'
import Settings from './pages/Settings.tsx'
import Blacklist from './pages/Blacklist.tsx'
import Variables from './pages/Variables.tsx'
import { loadConfig, saveConfig } from './storage/config.ts'

type WaNotice =
  | { kind: 'disconnected'; tabId: number; text: string }
  | { kind: 'warn'; text: string }
  | null

export default function App() {
  const [enabled, setEnabled] = useState(true)
  const [waNotice, setWaNotice] = useState<WaNotice>(null)

  const checkWaConnection = useCallback(async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (!tab?.id || !tab.url?.startsWith('https://web.whatsapp.com')) {
        setWaNotice(null)
        return
      }
      try {
        const res = await chrome.tabs.sendMessage(tab.id, { type: 'wpp-status' })
        if (!res?.ok) {
          setWaNotice({
            kind: 'disconnected',
            tabId: tab.id,
            text: 'WA Web disconnected. Refresh tab to resume.',
          })
        } else if (!res.ready) {
          setWaNotice({ kind: 'warn', text: 'WhatsApp Web is still initializing...' })
        } else if (res.authenticated === false) {
          setWaNotice({ kind: 'warn', text: 'WhatsApp Web is not logged in.' })
        } else {
          setWaNotice(null)
        }
      } catch {
        setWaNotice({
          kind: 'disconnected',
          tabId: tab.id,
          text: 'WA Web disconnected (extension reloaded).',
        })
      }
    } catch {
      // dev tab di luar extension
      setWaNotice(null)
    }
  }, [])

  useEffect(() => {
    loadConfig().then((c) => setEnabled(c.enabled))
    void Promise.resolve().then(() => checkWaConnection())
  }, [checkWaConnection])

  // Saat masih initializing / refreshing / belum login, cek ulang otomatis tiap 1.5 detik
  // sampai terhubung lalu banner langsung hilang.
  useEffect(() => {
    if (!waNotice || waNotice.kind !== 'warn') return
    const timer = window.setInterval(() => {
      void checkWaConnection()
    }, 1500)
    return () => clearInterval(timer)
  }, [waNotice, checkWaConnection])

  function toggle() {
    setEnabled((v) => {
      const next = !v
      void saveConfig({ enabled: next })
      return next
    })
  }

  function refreshWaTab(tabId: number) {
    try {
      chrome.tabs.reload(tabId)
      setWaNotice({ kind: 'warn', text: 'Refreshing WhatsApp Web...' })
      setTimeout(() => {
        void checkWaConnection()
      }, 2500)
    } catch {
      // abaikan
    }
  }

  return (
    <MemoryRouter initialEntries={['/']}>
      <Header enabled={enabled} onToggle={toggle} />
      <Tabs />
      {waNotice && (
        <div
          className={
            waNotice.kind === 'disconnected' ? 'nb-banner danger' : 'nb-banner'
          }
          role="alert"
        >
          <ExclamationTriangleIcon />
          <span className="nb-banner-text">{waNotice.text}</span>
          {waNotice.kind === 'disconnected' && (
            <button
              type="button"
              className="nb-banner-btn"
              onClick={() => refreshWaTab(waNotice.tabId)}
            >
              Refresh
            </button>
          )}
        </div>
      )}
      <div className="nb-content">
        <Routes>
          <Route path="/" element={<Rules />} />
          <Route path="/rules" element={<Rules />} />
          <Route path="/rules/new" element={<RuleForm />} />
          <Route path="/rules/:id" element={<RuleForm />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="/activity/:phone" element={<ActivityDetail />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/blacklist" element={<Blacklist />} />
          <Route path="/settings/variables/:kind" element={<Variables />} />
        </Routes>
      </div>
    </MemoryRouter>
  )
}
