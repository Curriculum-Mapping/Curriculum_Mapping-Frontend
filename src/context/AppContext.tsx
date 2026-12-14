/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { onSessionExpired, sessionChanged, sessionVersion } from '../features/auth/api'
import { api } from '../services/api'
import type { CourseSelection } from '../services/workspaceService'
import type { AcademicPeriod, Profile } from '../types/domain'

interface AppState {
  profile: Profile | null | undefined
  periods: AcademicPeriod[]
  loading: boolean
  sessionError: string
  periodError: string
  retrySession: () => void
  retryPeriods: () => void
  revision: number
  invalidate: () => void
  selectionSaved: (selection: CourseSelection) => void
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => void
  signingOut: boolean
  saveTheme: (theme: Profile['theme']) => Promise<void>
}

const AppContext = createContext<AppState | null>(null)

const msg = (failure: unknown, fallback: string) => failure instanceof Error ? failure.message : fallback

const logoutMarker = 'curriculum:logout-pending'
const logoutUnconfirmed = 'Signed out of this workspace. The server session could not be confirmed as closed.'

function hasPendingLogout() {
  try { return localStorage.getItem(logoutMarker) !== null } catch { return false }
}

function markLogout(pending: boolean) {
  try {
    if (pending) localStorage.setItem(logoutMarker, '1')
    else localStorage.removeItem(logoutMarker)
  } catch { /* The in-memory session is still cleared when browser storage is unavailable. */ }
}


export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null | undefined>(() => hasPendingLogout() ? null : undefined)
  const [periods, setPeriods] = useState<AcademicPeriod[]>([])
  const [sessionError, setSessionError] = useState(() => hasPendingLogout() ? logoutUnconfirmed : '')
  const [signingOut, setSigningOut] = useState(false)
  const signOutInFlight = useRef(false)
  const [periodError, setPeriodError] = useState('')
  const [revision, setRevision] = useState(0)
  const [sessionAttempt, setSessionAttempt] = useState(0)
  const [periodAttempt, setPeriodAttempt] = useState(0)
  const accountId = profile?.id

  const clearSession = useCallback(() => {
    sessionChanged()
    setProfile(null)
    setPeriods([])
    setPeriodError('')
  }, [])

  const expireSession = useCallback(() => {
    clearSession()
    setSessionError('Your session expired. Sign in to continue.')
  }, [clearSession])

  useEffect(() => onSessionExpired(expireSession), [expireSession])

  useEffect(() => {
    function storage(event: StorageEvent) {
      if (event.key === logoutMarker && event.newValue !== null) clearSession()
    }
    function pageShow(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('storage', storage)
    window.addEventListener('pageshow', pageShow)
    return () => {
      window.removeEventListener('storage', storage)
      window.removeEventListener('pageshow', pageShow)
    }
  }, [clearSession])

  useEffect(() => {
    if (hasPendingLogout()) return
    const controller = new AbortController()
    api.session(controller.signal).then((session) => {
      if (!controller.signal.aborted) setProfile(session)
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setSessionError(msg(failure, 'Could not restore your session.'))
    })
    return () => controller.abort()
  }, [sessionAttempt])

  useEffect(() => {
    if (!accountId) return
    const controller = new AbortController()
    api.academicPeriods(controller.signal).then((calendar) => {
      if (!controller.signal.aborted) setPeriods(calendar)
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted && !(failure instanceof DOMException && failure.name === 'AbortError')) {
        setPeriodError(msg(failure, 'Could not load academic periods.'))
      }
    })
    return () => controller.abort()
  }, [accountId, periodAttempt])

  const invalidate = useCallback(() => setRevision((previous) => previous + 1), [])

  const value: AppState = {
    profile, periods, loading: profile === undefined, sessionError, periodError, revision, invalidate,
    retrySession: () => { setSessionError(''); setSessionAttempt((value) => value + 1) },
    retryPeriods: () => { setPeriodError(''); setPeriodAttempt((value) => value + 1) },
    selectionSaved: ({ hasCompletedOnboarding }) => {
      setProfile((current) => current?.role === 'LECTURER' ? { ...current, hasCompletedOnboarding } : current)
      invalidate()
    },
    signIn: async (email, password) => {
      if (signOutInFlight.current) throw new Error('Sign-out is still in progress.')
      const next = await api.signIn(email, password)
      markLogout(false)
      sessionChanged()
      setPeriods([])
      setPeriodError('')
      setSessionError('')
      setProfile(next)
    },
    signingOut,
    signOut: () => {
      if (signOutInFlight.current) return
      signOutInFlight.current = true
      setSigningOut(true)
      markLogout(true)
      clearSession()
      setSessionError('')
      void api.signOut().then(
        () => markLogout(false),
        () => setSessionError(logoutUnconfirmed),
      ).finally(() => {
        signOutInFlight.current = false
        setSigningOut(false)
      })
    },
    saveTheme: async (theme) => {
      const previous = profile?.theme
      const version = sessionVersion()
      setProfile((current) => current && { ...current, theme })
      try {
        const saved = await api.saveTheme(theme)
        if (version === sessionVersion()) setProfile((current) => current && { ...current, theme: saved.theme })
      } catch (failure) {
        if (previous && version === sessionVersion()) {
          setProfile((current) => current?.theme === theme ? { ...current, theme: previous } : current)
        }
        throw failure
      }
    },
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be used inside AppProvider')
  return value
}
