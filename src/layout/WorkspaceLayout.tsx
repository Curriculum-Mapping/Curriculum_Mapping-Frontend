import { Activity, FolderKanban, LayoutGrid, LogOut, Menu, ScanText, UserCog, Workflow, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { homeFor, request } from '../features/auth/api'
import type { Profile } from '../features/auth/api'

const navigation = [
  { path: '/course-overview', label: 'Course Overview', icon: LayoutGrid, coordinator: true },
  { path: '/course-workspace', label: 'Course Workspace', icon: FolderKanban },
  { path: '/extractor', label: 'Extractor', icon: ScanText },
  { label: 'Mapper', icon: Workflow },
  { path: '/activities', label: 'Activities', icon: Activity, coordinator: true },
  { path: '/account', label: 'Account & Preference', icon: UserCog },
]

export default function WorkspaceLayout({
  profile,
  onSignedOut,
}: {
  profile: Profile
  onSignedOut: () => void
}) {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const mobileMenu = useRef<HTMLButtonElement>(null)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')
  const needsSetup = profile.hasCompletedOnboarding === false
  const initials = profile.displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('')
  const page = needsSetup
    ? 'Course Setup'
    : navigation.find(({ path }) => path && (pathname === path || pathname.startsWith(`${path}/`)))?.label

  async function signOut() {
    setSigningOut(true)
    setError('')
    try {
      await request<void>('/auth/sign-out', { method: 'POST' })
      onSignedOut()
    } catch {
      setError('Unable to sign out. Try again.')
      setSigningOut(false)
    }
  }

  return (
    <div className="workspace" data-theme={profile.theme}>
      <aside className="sidebar" data-menu-open={menuOpen} onKeyDown={(event) => {
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false)
          mobileMenu.current?.focus()
        }
      }}>
        <div className="sidebar-main">
          <div className="sidebar-brand-row">
            <Link className="brand" to={homeFor(profile)} onClick={() => setMenuOpen(false)}>
              <span className="brand-mark" aria-hidden="true">C</span>
              <span><strong>Curriculum Mapping</strong><small>CADT IDT · Group 15</small></span>
            </Link>
            <button type="button" className="mobile-menu-toggle" ref={mobileMenu} aria-label="Workspace menu"
              aria-expanded={menuOpen} aria-controls={needsSetup ? 'workspace-account' : 'workspace-menu workspace-account'}
              onClick={() => setMenuOpen(!menuOpen)}>
              {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
          {!needsSetup && (
            <nav id="workspace-menu" aria-label="Workspace Menu">
              <div className="menu-label">Workspace Menu</div>
              {navigation
                .filter((item) => !item.coordinator || profile.role === 'PROGRAM_COORDINATOR')
                .map(({ path, label, icon: Icon }) => path ? (
                  <NavLink key={path} className="nav-item" to={path} onClick={() => setMenuOpen(false)}>
                    <Icon size={16} aria-hidden="true" /> {label}
                  </NavLink>
                ) : (
                  <span className="nav-item nav-disabled" key={label} role="link" aria-disabled="true"
                    aria-label="Mapper, Coming later" title="Coming later">
                    <Icon size={16} aria-hidden="true" /> {label}
                  </span>
                ))}
            </nav>
          )}
        </div>
        <footer id="workspace-account" className="sidebar-footer">
          <div className="account-summary">
            <span className="avatar" aria-hidden="true">{initials}</span>
            <div>
              <strong>{profile.displayName}</strong>
              <small>{profile.role === 'LECTURER' ? 'Lecturer' : 'Program Coordinator'}</small>
            </div>
            <button type="button" className="sign-out" onClick={signOut} disabled={signingOut}
              aria-label="Sign out" title="Sign out">
              <LogOut size={16} aria-hidden="true" />
            </button>
          </div>
          {error && <p className="sidebar-error" role="alert">{error}</p>}
        </footer>
      </aside>
      <div className="workspace-content">
        <header className="workspace-header">
          <span>Workspace</span>
          {page && <><span aria-hidden="true">/</span><h1>{page}</h1></>}
        </header>
        <main className="workspace-page">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
