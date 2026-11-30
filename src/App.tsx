import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppProvider, useApp } from './context/AppContext'
import AccountPage from './features/account/AccountPage'
import ActivitiesPage from './features/activities/ActivitiesPage'
import SignIn from './features/auth/SignInPage'
import CourseDetailPage from './features/courses/pages/CourseDetailPage'
import CoursesOverviewPage from './features/courses/pages/CoursesOverviewPage'
import LecturerSetupPage from './features/courses/pages/LecturerSetupPage'
import LecturersPage from './features/courses/pages/LecturersPage'
import WorkspaceDirectoryPage from './features/courses/pages/WorkspaceDirectoryPage'
import Extractor from './features/extractor/ExtractorPage'
import WorkspaceLayout from './layout/WorkspaceLayout'

function AppRoutes() {
  const { profile, loading, signOut } = useApp()

  if (loading || profile === undefined) {
    return <main className="loading-screen"><span className="brand-mark">C</span><p>Preparing your academic workspace…</p></main>
  }

  if (!profile) {
    return <Routes><Route path="/sign-in" element={<SignIn />} /><Route path="*" element={<Navigate to="/sign-in" replace />} /></Routes>
  }

  const home = profile.role === 'PROGRAM_COORDINATOR'
    ? '/course-overview'
    : profile.hasCompletedOnboarding ? '/course-workspace' : '/setup/courses'
  const blocked = <Navigate to={home} replace />
  const needsOnboarding = profile.role === 'LECTURER' && profile.hasCompletedOnboarding === false

  return (
    <Routes>
      <Route element={<WorkspaceLayout />}>
        <Route path="/" element={<Navigate to={home} replace />} />
        <Route path="/sign-in" element={<Navigate to={home} replace />} />
        {needsOnboarding ? (
          <>
            <Route path="/setup/courses" element={<LecturerSetupPage />} />
            <Route path="*" element={blocked} />
          </>
        ) : (
          <>
            <Route path="/course-overview" element={profile.role === 'PROGRAM_COORDINATOR' ? <CoursesOverviewPage /> : blocked} />
            <Route path="/lecturers" element={profile.role === 'PROGRAM_COORDINATOR' ? <LecturersPage /> : blocked} />
            <Route path="/course-workspace" element={<WorkspaceDirectoryPage />} />
            <Route path="/course-workspace/:courseId" element={<CourseDetailPage />} />
            <Route path="/extractor" element={<Extractor coordinator={profile.role === 'PROGRAM_COORDINATOR'} onExpired={() => void signOut()} />} />
            <Route path="/activities" element={profile.role === 'PROGRAM_COORDINATOR' ? <ActivitiesPage /> : blocked} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/manage-courses" element={profile.role === 'LECTURER' ? <LecturerSetupPage manage /> : blocked} />
            <Route path="*" element={blocked} />
          </>
        )}
      </Route>
    </Routes>
  )
}

export default function App() {
  return <BrowserRouter><AppProvider><AppRoutes /></AppProvider></BrowserRouter>
}
