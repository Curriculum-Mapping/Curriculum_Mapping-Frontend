import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppProvider, useApp } from './context/AppContext'
import WorkspaceLayout from './layout/WorkspaceLayout'
import AccountPage from './pages/AccountPage'
import ActivitiesPage from './pages/ActivitiesPage'
import CourseDetailPage from './pages/CourseDetailPage'
import CoursesOverviewPage from './pages/CoursesOverviewPage'
import Extractor from './pages/Extractor'
import LecturerSetupPage from './pages/LecturerSetupPage'
import SignIn from './pages/SignIn'
import WorkspaceDirectoryPage from './pages/WorkspaceDirectoryPage'

function AppRoutes() {
  const { profile, loading, signOut } = useApp()
  if (loading || profile === undefined) return <main className="loading-screen"><span className="brand-mark">C</span><p>Preparing your academic workspace…</p></main>
  if (!profile) return <Routes><Route path="/sign-in" element={<SignIn/>}/><Route path="*" element={<Navigate to="/sign-in" replace/>}/></Routes>
  const home = profile.role === 'PROGRAM_COORDINATOR' ? '/course-overview' : profile.hasCompletedOnboarding ? '/course-workspace' : '/setup/courses'
  const blocked = <Navigate to={home} replace/>
  const expire = () => { void signOut() }
  return <Routes><Route element={<WorkspaceLayout/>}><Route path="/" element={<Navigate to={home} replace/>}/><Route path="/sign-in" element={<Navigate to={home} replace/>}/>{!profile.hasCompletedOnboarding ? <><Route path="/setup/courses" element={<LecturerSetupPage/>}/><Route path="*" element={blocked}/></> : <><Route path="/course-overview" element={profile.role==='PROGRAM_COORDINATOR'?<CoursesOverviewPage/>:blocked}/><Route path="/course-workspace" element={<WorkspaceDirectoryPage/>}/><Route path="/course-workspace/:courseId" element={<CourseDetailPage/>}/><Route path="/extractor" element={<Extractor coordinator={profile.role === 'PROGRAM_COORDINATOR'} onExpired={expire}/>}/><Route path="/activities" element={profile.role==='PROGRAM_COORDINATOR'?<ActivitiesPage/>:blocked}/><Route path="/account" element={<AccountPage/>}/><Route path="/manage-courses" element={profile.role==='LECTURER'?<LecturerSetupPage manage/>:blocked}/><Route path="*" element={blocked}/></>}</Route></Routes>
}
export default function App(){return <BrowserRouter><AppProvider><AppRoutes/></AppProvider></BrowserRouter>}
