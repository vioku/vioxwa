import { useEffect, useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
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

export default function App() {
  const [enabled, setEnabled] = useState(true)

  useEffect(() => {
    loadConfig().then((c) => setEnabled(c.enabled))
  }, [])

  function toggle() {
    setEnabled((v) => {
      const next = !v
      void saveConfig({ enabled: next })
      return next
    })
  }

  return (
    <MemoryRouter initialEntries={['/']}>
      <Header enabled={enabled} onToggle={toggle} />
      <Tabs />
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
