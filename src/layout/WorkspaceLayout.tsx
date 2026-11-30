import { Activity, CalendarDays, FolderKanban, LayoutGrid, LogOut, Menu, ScanText, UserCog, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useApp } from '../context/AppContext'

const items = [
  { to: '/course-overview', label: 'Courses Overview', icon: LayoutGrid },
  { to: '/course-workspace', label: 'Course Workspace', icon: FolderKanban },
  { to: '/extractor', label: 'Extractor', icon: ScanText },
  { to: '/activities', label: 'Activities', icon: Activity, coordinator: true },
  { to: '/account', label: 'Account & Preference', icon: UserCog },
]

export default function WorkspaceLayout() {
  const { profile, signOut } = useApp(); const { pathname } = useLocation(); const [open, setOpen] = useState(false); const [pending, setPending] = useState(false)
  if (!profile) return null
  const coordinator = profile.role === 'PROGRAM_COORDINATOR'
  const visible = items.filter((item) => !item.coordinator || coordinator)
  const current = visible.find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))?.label ?? 'Workspace'
  const initials = profile.displayName.split(/\s+/).map((word) => word[0]).slice(0,2).join('')
  async function leave() { setPending(true); await signOut() }
  return <div className="app-shell" data-theme={profile.theme}>
    <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X/> : <Menu/>}</button>
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-main">
        <Link className="brand" to={coordinator ? '/course-overview' : '/extractor'} onClick={() => setOpen(false)}><span className="brand-mark">C</span><span><strong>Curriculum Mapping</strong><small>CADT IDT · Group 15</small></span></Link>
        <nav aria-label="Workspace menu">{visible.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className="nav-item" onClick={() => setOpen(false)}><Icon/><span>{label}</span></NavLink>)}</nav>
      </div>
      <footer className="sidebar-footer"><span className="avatar">{initials}</span><div><strong>{profile.displayName}</strong><small>{profile.role === 'LECTURER' ? 'Lecturer' : 'Program Coordinator'}</small></div><button onClick={leave} disabled={pending} aria-label="Sign out"><LogOut/></button></footer>
    </aside>
    <section className="main-shell"><header className="topbar"><div><span>Workspace</span><b>/</b><strong>{current}</strong></div><div className="top-actions"><span className="period-chip"><CalendarDays/> AY 2026–2027</span><Link className="header-avatar" to="/account" aria-label="Account">{initials}</Link></div></header><main className="page"><Outlet/></main></section>
  </div>
}
