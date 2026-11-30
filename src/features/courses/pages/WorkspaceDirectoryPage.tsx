import { BadgeCheck, BookOpenCheck, CircleAlert, FolderOpen, Settings2 } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { EmptyState, PageHeader, Pagination } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import { accessibleCourses, confirmedCloCount, emptyFilters, filterCourses } from '../../../utils/courses'
import CourseFilters from '../components/CourseFilters'
import CourseYearGroups from '../components/CourseYearGroups'
import '../courses.css'

export default function WorkspaceDirectoryPage() {
  const pageSize = 9
  const { profile, courses } = useApp()
  const [filters, setFilters] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  if (!profile) return null

  const accessible = accessibleCourses(profile, courses)
  const visible = filterCourses(accessible, filters)
  const pageCourses = visible.slice((page - 1) * pageSize, page * pageSize)
  const filtersAreEmpty = Object.values(filters).every((value) => !value)
  const confirmedCount = accessible.filter((course) => course.status === 'CONFIRMED' || confirmedCloCount(course) > 0).length
  const attentionCount = accessible.filter((course) => course.status === 'NO_SYLLABUS' || course.status === 'AWAITING_REVIEW').length

  if (profile.role === 'LECTURER' && accessible.length === 1 && filtersAreEmpty) {
    return <Navigate to={`/course-workspace/${accessible[0].id}`} replace />
  }

  const manageLink = profile.role === 'LECTURER'
    ? <Link className="button secondary" to="/manage-courses"><Settings2 />Manage courses</Link>
    : undefined

  return (
    <section className="course-workspace-page">
      <PageHeader
        eyebrow="Course workspace"
        title="Your course workspaces"
        description="Open a course to review its syllabus, manage extracted learning outcomes, and track preparation status."
        action={manageLink}
      />

      <section className="workspace-summary" aria-label="Workspace summary">
        <article><span className="workspace-summary__icon blue"><BookOpenCheck /></span><div><strong>{accessible.length}</strong><span>Accessible courses</span></div></article>
        <article><span className="workspace-summary__icon amber"><CircleAlert /></span><div><strong>{attentionCount}</strong><span>Need attention</span></div></article>
        <article><span className="workspace-summary__icon green"><BadgeCheck /></span><div><strong>{confirmedCount}</strong><span>Fully confirmed</span></div></article>
        <div className="workspace-status-legend"><span><i className="gray" />No syllabus</span><span><i className="blue" />Syllabus ready</span><span><i className="amber" />Awaiting review</span><span><i className="green" />Confirmed</span></div>
      </section>

      <CourseFilters value={filters} onChange={(next) => { setFilters(next); setPage(1) }} resultCount={visible.length} />

      {visible.length ? (
        <><CourseYearGroups courses={pageCourses} /><Pagination page={page} pageSize={pageSize} total={visible.length} onPageChange={setPage} /></>
      ) : (
        <EmptyState
          icon={<FolderOpen />}
          title={accessible.length ? 'No courses match these filters' : 'No courses selected'}
          description={accessible.length ? 'Clear or adjust the filters to see more course workspaces.' : 'Choose course offerings to add them to your workspace.'}
          action={!accessible.length && profile.role === 'LECTURER' ? <Link className="button primary" to="/manage-courses">Manage courses</Link> : undefined}
        />
      )}
    </section>
  )
}
