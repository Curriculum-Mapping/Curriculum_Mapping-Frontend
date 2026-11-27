import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useParams, useSearchParams } from 'react-router'
import { ApiError, homeFor, request } from './features/auth/api'
import type { Profile } from './features/auth/api'
import WorkspaceLayout from './layout/WorkspaceLayout'
import SignIn from './pages/SignIn'
import Extractor, { ConfirmedCloView } from './pages/Extractor'
import { extractorPath } from './features/extractor/api'

function FeaturePage({
  endpoint,
  secondary,
  onExpired,
  action,
}: {
  endpoint: string
  secondary?: string
  onExpired: () => void
  action?: React.ReactNode
}) {
  const [failure, setFailure] = useState('')
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const endpoints = secondary ? [endpoint, secondary] : [endpoint]
    Promise.all(endpoints.map((path) => request<void>(path, { signal: controller.signal })))
      .then(() => { if (!controller.signal.aborted) setLoaded(true) })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.status === 401) {
          onExpired()
          return
        }
        setFailure(error instanceof ApiError ? error.message : 'Unable to load this page. Try again.')
      })
    return () => controller.abort()
  }, [endpoint, secondary, onExpired])

  return failure ? <p role="alert">{failure}</p> : loaded && action ? <div className="extractor">{action}</div> : null
}

function CourseFeaturePage({ onExpired }: { onExpired: () => void }) {
  const { courseId } = useParams()
  const [search] = useSearchParams()
  if (!courseId) return null
  const detail = `/courses/${encodeURIComponent(courseId)}`
  if (search.get('tab') === 'confirmed-clos') return <ConfirmedCloView key={courseId} courseId={courseId} onExpired={onExpired} />
  return <FeaturePage key={detail} endpoint={detail} secondary={`${detail}/history`} onExpired={onExpired}
    action={<Link className="extractor-button" to={extractorPath(courseId)}>Open Extractor</Link>} />
}

function AccountRoutes() {
  const [profile, setProfile] = useState<Profile | null | undefined>()
  const [sessionError, setSessionError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const clearSession = useCallback(() => setProfile(null), [])

  useEffect(() => {
    const controller = new AbortController()
    request<Profile>('/auth/me', { signal: controller.signal })
      .then((account) => {
        if (!controller.signal.aborted) setProfile(account)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.status === 401) clearSession()
        else setSessionError(true)
      })
    return () => controller.abort()
  }, [attempt, clearSession])

  if (sessionError) {
    return (
      <main className="session-status">
        <p role="alert">Unable to connect to the session service.</p>
        <button className="primary-button" onClick={() => {
          setSessionError(false)
          setAttempt((value) => value + 1)
        }}>Try again</button>
      </main>
    )
  }
  if (profile === undefined) return <main className="session-status" role="status">Checking your session…</main>
  if (!profile) {
    return (
      <Routes>
        <Route path="/sign-in" element={<SignIn onSignedIn={setProfile} />} />
        <Route path="*" element={<Navigate to="/sign-in" replace />} />
      </Routes>
    )
  }

  const home = homeFor(profile)
  const coordinator = profile.role === 'PROGRAM_COORDINATOR'
  const page = (endpoint: string, secondary?: string) => (
    <FeaturePage key={endpoint} endpoint={endpoint} secondary={secondary} onExpired={clearSession} />
  )
  const denied = <p role="alert">This page is unavailable for your role. <Link to={home}>Return to your workspace</Link></p>
  const layout = <WorkspaceLayout profile={profile} onSignedOut={clearSession} />

  return (
    <Routes>
      <Route path="/" element={<Navigate to={home} replace />} />
      <Route path="/sign-in" element={<Navigate to={home} replace />} />
      {profile.hasCompletedOnboarding === false ? (
        <>
          <Route element={layout}>
            <Route path="/setup/courses" element={page('/academic-periods', '/lecturers/me/courses')} />
          </Route>
          <Route path="*" element={<Navigate to={home} replace />} />
        </>
      ) : (
        <Route element={layout}>
          <Route path="/course-overview" element={coordinator ? page('/courses/overview', '/courses') : denied} />
          <Route path="/course-workspace" element={page('/courses')} />
          <Route path="/course-workspace/:courseId" element={<CourseFeaturePage onExpired={clearSession} />} />
          <Route path="/extractor" element={<Extractor coordinator={coordinator} onExpired={clearSession} />} />
          <Route path="/activities" element={coordinator ? page('/activities') : denied} />
          <Route path="/account" element={page('/auth/me')} />
          <Route path="*" element={<Navigate to={home} replace />} />
        </Route>
      )}
    </Routes>
  )
}

export default function App() {
  return <BrowserRouter><AccountRoutes /></BrowserRouter>
}
