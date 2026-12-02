import { Activity, BookOpenCheck, CalendarDays, FolderKanban, LayoutGrid, LogOut, Menu, ScanText, Settings2, UserCog, Workflow, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useApp } from '../context/AppContext'

const items = [
  { to: '/setup/courses', label: 'Course setup', icon: BookOpenCheck, setupOnly: true },
  { to: '/course-overview', label: 'Courses Overview', icon: LayoutGrid, coordinator: true },
  { to: '/course-workspace', label: 'Course Workspace', icon: FolderKanban },
  { to: '/extractor', label: 'Extractor', icon: ScanText },
  { label: 'Mapper', icon: Workflow, disabled: true, availableDuringSetup: true },
  { to: '/manage-courses', label: 'Manage my courses', icon: Settings2, lecturer: true },
  { to: '/activities', label: 'Activities', icon: Activity, coordinator: true },
  { to: '/account', label: 'Account & Preference', icon: UserCog, availableDuringSetup: true },
]

export default function WorkspaceLayout({ home }: { home: string }) {
  const { profile, signOut, periods, periodError, retryPeriods } = useApp()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  if (!profile) return null
  const coordinator = profile.role === 'PROGRAM_COORDINATOR'
  const setup = !coordinator && profile.hasCompletedOnboarding === false
  const visible = items.filter((item) => {
    if (setup) return item.setupOnly || item.availableDuringSetup
    return !item.setupOnly && (!item.coordinator || coordinator) && (!item.lecturer || !coordinator)
  })
  const current = visible.find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))?.label ?? 'Workspace'
  const initials = profile.displayName.split(/\s+/).map((word) => word[0]).slice(0,2).join('')
  async function leave() {
    if (pending) return
    setPending(true)
    setError('')
    try { await signOut() }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not sign out.') }
    finally { setPending(false) }
  }
  return <div className="app-shell" data-theme={profile.theme}>
    <button type="button" className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open} aria-controls="workspace-sidebar">{open ? <X/> : <Menu/>}</button>
    <aside id="workspace-sidebar" className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-main">
        <Link className="brand" to={home} onClick={() => setOpen(false)}><span className="brand-mark">C</span><span><strong>Curriculum Mapping</strong><small>CADT IDT · Group 15</small></span></Link>
        <nav aria-label="Workspace menu">{visible.map(({ to, label, icon: Icon, disabled }) => disabled || !to
          ? <span key={label} className="nav-item disabled" aria-disabled="true" title="Coming later"><Icon/><span>{label}<small>Coming later</small></span></span>
          : <NavLink key={to} to={!coordinator && to === '/course-workspace' ? '/course-workspace?browse=1' : to} className="nav-item" onClick={() => setOpen(false)}><Icon/><span>{label}</span></NavLink>)}</nav>
      </div>
      <footer className="sidebar-footer"><span className="avatar">{initials}</span><div><strong>{profile.displayName}</strong><small>{profile.role === 'LECTURER' ? 'Lecturer' : 'Program Coordinator'}</small></div><button onClick={leave} disabled={pending} aria-label="Sign out"><LogOut/></button></footer>
    </aside>
    <section className="main-shell">
      <header className="topbar">
        <div className="topbar-location">
          <span>Workspace</span><b>/</b><strong>{current}</strong>
        </div>
        <div className="top-actions">{periods[0] && <span className="period-chip"><CalendarDays aria-hidden="true" /> Latest AY {periods[0].academicYear}</span>}<Link className="header-avatar" to="/account" aria-label="Account">{initials}</Link></div>
      </header>
      <main className="page">
        {error && <p role="alert">{error}</p>}
        {periodError && <p role="alert">{periodError} <button className="button secondary" onClick={retryPeriods}>Retry periods</button></p>}
        <Outlet />
      </main>
    </section>
  </div>
}
