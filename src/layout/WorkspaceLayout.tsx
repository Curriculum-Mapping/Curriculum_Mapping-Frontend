import { Activity, CalendarDays, FolderKanban, LayoutGrid, LogOut, Menu, ScanText, UserCog, UsersRound, Workflow, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useApp } from '../context/AppContext'

const items = [
  { to: '/course-overview', label: 'Courses Overview', icon: LayoutGrid, coordinator: true },
  { to: '/lecturers', label: 'Lecturers', icon: UsersRound, coordinator: true },
  { to: '/course-workspace', label: 'Course Workspace', icon: FolderKanban },
  { to: '/extractor', label: 'Extractor', icon: ScanText },
  { label: 'Mapper', icon: Workflow, disabled: true },
  { to: '/activities', label: 'Activities', icon: Activity, coordinator: true },
  { to: '/account', label: 'Account & Preference', icon: UserCog },
]

export default function WorkspaceLayout() {
  const { profile, signOut } = useApp(); const { pathname } = useLocation(); const [open, setOpen] = useState(false); const [pending, setPending] = useState(false)
  if (!profile) return null
  const visible = items.filter((item) => !item.coordinator || profile.role === 'PROGRAM_COORDINATOR')
  const current = pathname.startsWith('/setup') ? 'Course Setup' : visible.find((item) => item.to && (pathname === item.to || pathname.startsWith(`${item.to}/`)))?.label ?? 'Workspace'
  const initials = profile.displayName.split(/\s+/).map((word) => word[0]).slice(0,2).join('')
  async function leave() { setPending(true); await signOut() }
  return <div className="app-shell" data-theme={profile.theme}>
    <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X/> : <Menu/>}</button>
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-main">
        <Link className="brand" to={profile.role === 'PROGRAM_COORDINATOR' ? '/course-overview' : '/course-workspace'} onClick={() => setOpen(false)}><span className="brand-mark">C</span><span><strong>Curriculum Mapping</strong><small>CADT IDT · Group 15</small></span></Link>
        {!pathname.startsWith('/setup') && <nav aria-label="Workspace menu">{visible.map(({ to, label, icon: Icon, disabled }) => disabled ? <div key={label} className="nav-item disabled" aria-disabled="true" title="Coming later"><Icon/><span>{label}<small>Coming later</small></span></div> : <NavLink key={to} to={to!} className="nav-item" onClick={() => setOpen(false)}><Icon/><span>{label}</span></NavLink>)}</nav>}
        <div className="scope-card"><Workflow size={16}/><div><strong>Phase 1 workspace</strong><p>CLO extraction and review active. Mapping arrives later.</p></div></div>
      </div>
      <footer className="sidebar-footer"><span className="avatar">{initials}</span><div><strong>{profile.displayName}</strong><small>{profile.role === 'LECTURER' ? 'Lecturer' : 'Program Coordinator'}</small></div><button onClick={leave} disabled={pending} aria-label="Sign out"><LogOut/></button></footer>
    </aside>
    <section className="main-shell"><header className="topbar"><div><span>Workspace</span><b>/</b><strong>{current}</strong></div><div className="top-actions"><span className="period-chip"><CalendarDays/> AY 2026–2027</span><Link className="header-avatar" to="/account" aria-label="Account">{initials}</Link></div></header><main className="page"><Outlet/></main></section>
  </div>
}
