import { NavLink } from 'react-router'

const TABS = [
  { to: '/rules', label: 'Rules', end: false },
  { to: '/activity', label: 'Activity', end: false },
  { to: '/settings', label: 'Settings', end: false },
]

export default function Tabs() {
  return (
    <nav className="nb-tabs">
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          className={({ isActive }) => (isActive ? 'nb-tab active' : 'nb-tab')}
        >
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}
