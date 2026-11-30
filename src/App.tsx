import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppProvider, useApp } from './context/AppContext'
import AccountPage from './features/account/AccountPage'
import ActivitiesPage from './features/activities/ActivitiesPage'
import SignIn from './features/auth/SignInPage'
import CourseDetailPage from './features/courses/pages/CourseDetailPage'
import CoursesOverviewPage from './features/courses/pages/CoursesOverviewPage'
import WorkspaceDirectoryPage from './features/courses/pages/WorkspaceDirectoryPage'
import Extractor from './features/extractor/ExtractorPage'
import WorkspaceLayout from './layout/WorkspaceLayout'

function AppRoutes() {
  const { profile, loading } = useApp()

  if (loading || profile === undefined) {
    return <main className="loading-screen"><span className="brand-mark">C</span><p>Preparing your academic workspace…</p></main>
  }

  if (!profile) {
    return <Routes><Route path="/sign-in" element={<SignIn />} /><Route path="*" element={<Navigate to="/sign-in" replace />} /></Routes>
  }

  const coordinator = profile.role === 'PROGRAM_COORDINATOR'
  const home = coordinator ? '/course-overview' : '/extractor'

  return (
    <Routes>
      <Route element={<WorkspaceLayout />}>
        <Route path="/extractor" element={<Extractor />} />
        <Route path="/course-overview" element={<CoursesOverviewPage />} />
        <Route path="/course-workspace" element={<WorkspaceDirectoryPage />} />
        <Route path="/course-workspace/:courseId" element={<CourseDetailPage />} />
        <Route path="/account" element={<AccountPage />} />
        {coordinator && <Route path="/activities" element={<ActivitiesPage />} />}
        <Route path="*" element={<Navigate to={home} replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return <BrowserRouter><AppProvider><AppRoutes /></AppProvider></BrowserRouter>
}
