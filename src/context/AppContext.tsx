/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../services/api'
import type { ActivityRecord, Course, CourseInput, LecturerOption, Profile, Theme } from '../types/domain'

interface AppState {
  profile: Profile | null | undefined; courses: Course[]; activities: ActivityRecord[]; lecturers: LecturerOption[]; loading: boolean
  signIn: (email: string, password: string) => Promise<Profile>; signOut: () => Promise<void>
  refresh: () => Promise<void>; saveSelections: (ids: string[]) => Promise<void>; saveTheme: (theme: Theme) => Promise<void>
  createCourse: (input: CourseInput) => Promise<Course>; updateCourse: (id: string, input: Pick<CourseInput, 'code'|'title'|'credits'|'studyHours'|'description'>) => Promise<Course>
  assignCoursesToLecturer: (lecturerId: string, courseIds: string[]) => Promise<void>
  upload: (id: string, file: File) => Promise<string[]>; deleteSyllabus: (id: string) => Promise<void>; saveDraft: (id: string, outcomes: string[]) => Promise<void>
  confirm: (id: string, outcomes: string[]) => Promise<void>; approveFinalClos: (id: string) => Promise<void>; rescan: (id: string) => Promise<string[]>; recordExport: (id: string, format: string) => Promise<void>
}

const AppContext = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null | undefined>()
  const [courses, setCourses] = useState<Course[]>([])
  const [activities, setActivities] = useState<ActivityRecord[]>([])
  const [lecturers, setLecturers] = useState<LecturerOption[]>([])
  const [loading, setLoading] = useState(true)

  async function refresh() {
    const [nextCourses, nextActivities, nextLecturers] = await Promise.all([api.courses(), api.activities(), api.lecturers()])
    setCourses(nextCourses); setActivities(nextActivities); setLecturers(nextLecturers)
  }

  useEffect(() => { api.session().then(async (session) => { setProfile(session); if (session) await refresh() }).finally(() => setLoading(false)) }, [])

  const value = useMemo<AppState>(() => ({
    profile, courses, activities, lecturers, loading,
    signIn: async (email, password) => { const next = await api.signIn(email, password); setProfile(next); await refresh(); return next },
    signOut: async () => { await api.signOut(); setProfile(null); setCourses([]); setActivities([]); setLecturers([]) },
    refresh,
    saveSelections: async (ids) => { setProfile(await api.saveSelections(ids)); await refresh() },
    saveTheme: async (theme) => { const previous = profile; setProfile(previous ? { ...previous, theme } : previous); try { setProfile(await api.saveTheme(theme)) } catch (error) { setProfile(previous); throw error } },
    createCourse: async (input) => { const course = await api.createCourse(input); await refresh(); return course },
    updateCourse: async (id, input) => { const course = await api.updateCourse(id, input); await refresh(); return course },
    assignCoursesToLecturer: async (lecturerId, courseIds) => { await api.assignCoursesToLecturer(lecturerId, courseIds); await refresh() },
    upload: async (id, file) => { const result = await api.upload(id, file); await refresh(); return result.outcomes },
    deleteSyllabus: async (id) => { await api.deleteSyllabus(id); await refresh() },
    saveDraft: async (id, outcomes) => { await api.saveDraft(id, outcomes); await refresh() },
    confirm: async (id, outcomes) => { await api.confirm(id, outcomes); await refresh() },
    approveFinalClos: async (id) => { await api.approveFinalClos(id); await refresh() },
    rescan: async (id) => { const outcomes = await api.rescan(id); await refresh(); return outcomes },
    recordExport: async (id, format) => { await api.recordExport(id, format); await refresh() },
  }), [profile, courses, activities, lecturers, loading])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() { const value = useContext(AppContext); if (!value) throw new Error('useApp must be used inside AppProvider'); return value }

