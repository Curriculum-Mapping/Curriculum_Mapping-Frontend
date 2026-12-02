import { Activity, BookOpenCheck, CalendarDays, FolderKanban, LayoutGrid, LogOut, PanelLeftClose, PanelLeftOpen, ScanText, Settings2, UserCog, Workflow } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useApp } from '../context/AppContext'

const items = [
  { to: '/setup/courses', label: 'Course setup', icon: BookOpenCheck, setupOnly: true },
  { to: '/course-overview', label: 'Courses Overview', icon: LayoutGrid, coordinator: true },
  { to: '/course-workspace', label: 'Course Workspace', icon: FolderKanban, lecturer: true },
  { to: '/extractor', label: 'Extractor', icon: ScanText },
  { to: '/mapper', label: 'Mapper', icon: Workflow },
  { to: '/manage-courses', label: 'Manage my courses', icon: Settings2, lecturer: true },
  { to: '/activities', label: 'Activities', icon: Activity, coordinator: true },
  { to: '/account', label: 'Account & Preference', icon: UserCog, availableDuringSetup: true },
]

const drawerViewport = '(max-width: 1100px)'
const minSidebarWidth = 240
const maxSidebarWidth = 420
const clampSidebarWidth = (width: number) => Math.max(minSidebarWidth, Math.min(maxSidebarWidth, Math.round(width)))

export default function WorkspaceLayout({ home }: { home: string }) {
  const { profile, signOut, periods, periodError, retryPeriods } = useApp()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [sidebarWidth, setSidebarWidth] = useState(256)
  const [resizing, setResizing] = useState(false)
  const [compact, setCompact] = useState(() => window.matchMedia(drawerViewport).matches)
  const menuToggle = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ pointerId: number; startX: number; startWidth: number } | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const drawerOpen = compact && open
  const railCollapsed = !compact && collapsed
  const canResize = !compact && !railCollapsed
  const sidebarExpanded = compact ? drawerOpen : !railCollapsed
  const toggleLabel = sidebarExpanded ? (compact ? 'Close sidebar' : 'Collapse sidebar') : (compact ? 'Open sidebar' : 'Expand sidebar')

  const closeSidebar = useCallback(() => {
    setOpen(false)
    menuToggle.current?.focus()
  }, [])

  useEffect(() => {
    const viewport = window.matchMedia(drawerViewport)
    function resize(event: MediaQueryListEvent) {
      setCompact(event.matches)
      if (!event.matches) setOpen(false)
      if (event.matches) {
        drag.current = null
        setResizing(false)
      }
    }
    viewport.addEventListener('change', resize)
    return () => viewport.removeEventListener('change', resize)
  }, [])

  useEffect(() => {
    if (!drawerOpen) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) closeSidebar()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [closeSidebar, drawerOpen])

  function startResize(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    const startWidth = event.currentTarget.parentElement?.getBoundingClientRect().width ?? sidebarWidth
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startWidth }
    setSidebarWidth(clampSidebarWidth(startWidth))
    setResizing(true)
  }

  function resizeSidebar(event: ReactPointerEvent<HTMLDivElement>) {
    const active = drag.current
    if (!active || active.pointerId !== event.pointerId) return
    setSidebarWidth(clampSidebarWidth(active.startWidth + event.clientX - active.startX))
  }

  function stopResize(event: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return
    drag.current = null
    setResizing(false)
  }

  function resizeWithKeyboard(event: ReactKeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case 'ArrowLeft': setSidebarWidth((width) => clampSidebarWidth(width - 16)); break
      case 'ArrowRight': setSidebarWidth((width) => clampSidebarWidth(width + 16)); break
      case 'Home': setSidebarWidth(minSidebarWidth); break
      case 'End': setSidebarWidth(maxSidebarWidth); break
      default: return
    }
    event.preventDefault()
  }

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
  return <div className="app-shell" data-theme={profile.theme} data-sidebar-collapsed={railCollapsed || undefined}
    data-sidebar-resizing={canResize && resizing || undefined}
    style={canResize ? { '--sidebar-width': `${sidebarWidth}px` } as CSSProperties : undefined}>
    <button ref={menuToggle} type="button" className="sidebar-toggle" onClick={() => {
      if (!compact) {
        drag.current = null
        setResizing(false)
        setCollapsed((value) => !value)
      }
      else if (drawerOpen) closeSidebar()
      else setOpen(true)
    }} aria-label={toggleLabel} title={toggleLabel} aria-expanded={sidebarExpanded} aria-controls="workspace-sidebar">
      {sidebarExpanded ? <PanelLeftClose aria-hidden="true" /> : <PanelLeftOpen aria-hidden="true" />}
    </button>
    {drawerOpen && <div className="sidebar-backdrop" aria-hidden="true" onClick={closeSidebar} />}
    <aside id="workspace-sidebar" className={`sidebar${drawerOpen ? ' open' : ''}`} inert={compact && !drawerOpen}>
      <div className="sidebar-main">
        <Link className="brand" to={home} aria-label="Curriculum Mapping home" title={railCollapsed ? 'Curriculum Mapping home' : undefined}
          onClick={drawerOpen ? closeSidebar : undefined}><span className="brand-mark" aria-hidden="true">C</span><span><strong>Curriculum Mapping</strong><small>CADT IDT · Group 15</small></span></Link>
        <nav aria-label="Workspace menu">{visible.map(({ to, label, icon: Icon }) =>
          <NavLink key={to} to={to === '/course-workspace' ? '/course-workspace?browse=1' : to} className="nav-item"
            aria-label={label} title={railCollapsed ? label : undefined} onClick={drawerOpen ? closeSidebar : undefined}>
            <Icon aria-hidden="true" /><span>{label}</span></NavLink>)}</nav>
      </div>
      <footer className="sidebar-footer"><span className="avatar">{initials}</span><div><strong>{profile.displayName}</strong><small>{profile.role === 'LECTURER' ? 'Lecturer' : 'Program Coordinator'}</small></div><button onClick={leave} disabled={pending} aria-label="Sign out" title={railCollapsed ? 'Sign out' : undefined}><LogOut aria-hidden="true" /></button></footer>
      {canResize && <div className="sidebar-resize-handle" role="separator" tabIndex={0} aria-label="Sidebar width"
        aria-controls="workspace-sidebar" aria-orientation="vertical" aria-valuemin={minSidebarWidth} aria-valuemax={maxSidebarWidth}
        aria-valuenow={sidebarWidth} aria-valuetext={`${sidebarWidth} pixels`}
        onPointerDown={startResize} onPointerMove={resizeSidebar} onPointerUp={stopResize}
        onPointerCancel={stopResize} onLostPointerCapture={stopResize} onKeyDown={resizeWithKeyboard} />}
    </aside>
    <section className="main-shell" inert={drawerOpen}>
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
