/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../services/api'
import type { AcademicPeriod, Profile } from '../types/domain'

interface AppState {
  profile: Profile | null | undefined
  periods: AcademicPeriod[]
  loading: boolean
  sessionError: string
  revision: number
  invalidate: () => void
  expireSession: () => void
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  saveTheme: (theme: Profile['theme']) => Promise<void>
}

const AppContext = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null | undefined>()
  const [periods, setPeriods] = useState<AcademicPeriod[]>([])
  const [sessionError, setSessionError] = useState('')
  const [revision, setRevision] = useState(0)
  const expireSession = useCallback(() => {
    setSessionError('Your session expired. Sign in to continue.')
    setProfile(null)
    setPeriods([])
  }, [])

  useEffect(() => {
    let active = true
    async function restore() {
      try {
        const session = await api.session()
        const catalog = session ? await api.academicPeriods() : []
        if (active) {
          setPeriods(catalog)
          setProfile(session)
        }
      } catch (failure) {
        if (active) {
          setSessionError(failure instanceof Error ? failure.message : 'Could not restore your session.')
          setProfile(null)
        }
      }
    }
    void restore()
    return () => { active = false }
  }, [])

  const value: AppState = {
    profile,
    periods,
    loading: profile === undefined,
    sessionError,
    revision,
    invalidate: () => setRevision((value) => value + 1),
    expireSession,
    signIn: async (email, password) => {
      const next = await api.signIn(email, password)
      setPeriods(await api.academicPeriods())
      setSessionError('')
      setProfile(next)
    },
    signOut: async () => {
      await api.signOut()
      setProfile(null)
      setPeriods([])
    },
    saveTheme: async (theme) => {
      const previous = profile
      setProfile((current) => current && { ...current, theme })
      try {
        const saved = await api.saveTheme(theme)
        setProfile((current) => current && { ...current, theme: saved.theme })
      } catch (failure) {
        setProfile(previous)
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
