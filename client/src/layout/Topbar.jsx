import { ChevronDown, Menu } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { getApiErrorMessage } from '../services/apiClient'

const titles = {
  '/': 'Overview',
  '/services': 'Services',
  '/releases': 'Releases',
  '/incidents': 'Incidents',
  '/activity': 'Activity',
}

export default function Topbar({ onOpenMenu }) {
  const { user, logout } = useAuth()
  const notify = useToast()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const pageTitle = useMemo(() => {
    const match = Object.keys(titles).find((path) => (
      path === '/' ? location.pathname === '/' : location.pathname.startsWith(path)
    ))
    return titles[match] || 'Workspace'
  }, [location.pathname])
  const initials = user?.name
    ?.split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'U'

  return (
    <header className="topbar">
      <div className="topbar-heading">
        <button type="button" className="mobile-menu-button icon-button" aria-label="Open navigation" onClick={onOpenMenu}>
          <Menu size={20} />
        </button>
        <div className="topbar-breadcrumb">
          <span>Workspace</span>
          <span className="breadcrumb-separator">/</span>
          <strong>{pageTitle}</strong>
        </div>
      </div>

      <div className="topbar-actions">
        <div className="profile-menu-wrap">
          <button
            type="button"
            className="profile-trigger"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <span className="avatar">{initials}</span>
            <span className="profile-trigger__name">
              <strong>{user?.name}</strong>
              <small>{user?.role}</small>
            </span>
            <ChevronDown size={16} />
          </button>
          {menuOpen && (
            <div className="profile-menu" role="menu">
              <div className="profile-menu__identity">
                <strong>{user?.name}</strong>
                <span>{user?.email}</span>
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  setMenuOpen(false)
                  try {
                    await logout()
                  } catch (error) {
                    notify(getApiErrorMessage(error, 'Signed out locally; the logout request could not be completed.'), 'error')
                  }
                }}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
