import {
  Activity,
  Boxes,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Gauge,
  Layers3,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'

const navigation = [
  { to: '/', label: 'Overview', icon: Gauge, end: true },
  { to: '/services', label: 'Services', icon: Boxes },
  { to: '/releases', label: 'Releases', icon: Layers3 },
  { to: '/incidents', label: 'Incidents', icon: CircleAlert },
  { to: '/activity', label: 'Activity', icon: Activity },
]

export default function Sidebar({ collapsed, onToggle, onNavigate }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark" aria-hidden="true">S</div>
        <div className="brand-copy">
          <strong>ShipShape</strong>
          <span>Release operations</span>
        </div>
        <button
          type="button"
          className="collapse-toggle"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={onToggle}
        >
          {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
        </button>
      </div>

      <div className="nav-section-label">Workspace</div>
      <nav className="side-nav" aria-label="Main navigation">
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
            title={collapsed ? label : undefined}
          >
            <Icon size={19} strokeWidth={1.8} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-note">
          <div className="sidebar-note__icon"><Activity size={17} /></div>
          <div>
            <strong>Stay release-ready</strong>
            <span>Track every change in one place.</span>
          </div>
        </div>
      </div>
    </aside>
  )
}
