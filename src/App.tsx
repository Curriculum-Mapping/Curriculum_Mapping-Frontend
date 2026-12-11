import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppProvider, useApp } from './context/AppContext'
import AccountPage from './features/account/AccountPage'
import ActivitiesPage from './features/activities/ActivitiesPage'
import SignIn from './features/auth/SignInPage'
import LecturerSetupPage from './features/courses/pages/LecturerSetupPage'
import CourseDetailPage from './features/courses/pages/CourseDetailPage'
import CoursesOverviewPage from './features/courses/pages/CoursesOverviewPage'
import WorkspaceDirectoryPage from './features/courses/pages/WorkspaceDirectoryPage'
import Extractor from './features/extractor/ExtractorPage'
import MajorSetupPage from './features/majors/MajorSetupPage'
import MapperPage from './features/mapper/MapperPage'
import PublicationsPage from './features/mapper/PublicationsPage'
import WorkspaceLayout from './layout/WorkspaceLayout'

function AppRoutes() {
  const { profile, loading, sessionError, retrySession, signOut } = useApp()

  if (profile === undefined && sessionError) {
    return <main className="loading-screen"><p role="alert">{sessionError}</p><button className="button secondary" onClick={retrySession}>Try again</button><button className="button secondary" onClick={signOut}>Sign out</button></main>
  }
  if (loading || profile === undefined) {
    return <main className="loading-screen"><span className="brand-mark">C</span><p>Preparing your academic workspace…</p></main>
  }

  if (!profile) {
    return <Routes><Route path="/sign-in" element={<SignIn />} /><Route path="*" element={<Navigate to="/sign-in" replace />} /></Routes>
  }

  const coordinator = profile.role === 'PROGRAM_COORDINATOR'
  const needsSetup = !coordinator && profile.hasCompletedOnboarding === false
  const home = coordinator ? '/course-overview' : needsSetup ? '/setup/courses' : '/course-workspace'

  return (
    <Routes>
      <Route element={<WorkspaceLayout key={profile.id} home={home} />}>
        <Route path="/account" element={<AccountPage />} />
        {needsSetup ? <Route path="/setup/courses" element={<LecturerSetupPage />} /> : <>
          <Route path="/extractor" element={<Extractor />} />
          <Route path="/mapper" element={<MapperPage />} />
          {coordinator ? <>
            <Route path="/mapper/publications" element={<PublicationsPage />} />
            <Route path="/course-overview" element={<CoursesOverviewPage />} />
            <Route path="/course-overview/new-major" element={<MajorSetupPage key="major" />} />
            <Route path="/course-overview/new-program" element={<MajorSetupPage key="program" degreeProgram />} />
            <Route path="/course-overview/:courseId" element={<CourseDetailPage section="/course-overview" />} />
            <Route path="/activities" element={<ActivitiesPage />} />
          </> : <>
            <Route path="/course-workspace" element={<WorkspaceDirectoryPage />} />
            <Route path="/course-workspace/:courseId" element={<CourseDetailPage section="/course-workspace" />} />
            <Route path="/manage-courses" element={<LecturerSetupPage manage />} />
          </>}
        </>}
        <Route path="*" element={<Navigate to={home} replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return <BrowserRouter><AppProvider><AppRoutes /></AppProvider></BrowserRouter>
}
