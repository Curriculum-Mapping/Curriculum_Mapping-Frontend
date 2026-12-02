import { BadgeCheck, BookOpenCheck, CircleAlert, FolderOpen } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { EmptyState, PageHeader, Pagination } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import { api } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import { courseQuery, emptyFilters } from '../../../utils/courses'
import CourseFilters from '../components/CourseFilters'
import CourseYearGroups from '../components/CourseYearGroups'
import '../courses.css'

export default function WorkspaceDirectoryPage() {
  const pageSize = 9
  const { profile } = useApp()
  const lecturer = profile?.role === 'LECTURER'
  const [search] = useSearchParams()
  const [filters, setFilters] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const load = useCallback((signal: AbortSignal) => api.listCourses({ ...courseQuery(filters), page, pageSize }, signal), [filters, page])
  const loadSummary = useCallback(async (signal: AbortSignal) => {
    const count = { page: 1, pageSize: 1 }
    const [all, confirmed, missing, awaiting] = await Promise.all([
      api.listCourses(count, signal), api.listCourses({ ...count, status: 'CONFIRMED' }, signal),
      api.listCourses({ ...count, status: 'NO_SYLLABUS' }, signal), api.listCourses({ ...count, status: 'AWAITING_REVIEW' }, signal),
    ])
    return { total: all.total, confirmed: confirmed.total, attention: missing.total + awaiting.total }
  }, [])
  const { data, error, retry } = useWorkspaceData(load)
  const summary = useWorkspaceData(loadSummary)
  const hasNoCourses = summary.data?.total === 0
  if (lecturer && page === 1 && data?.total === 1 && data.items.length &&
      !search.has('browse') && !Object.values(courseQuery(filters)).some(Boolean)) {
    return <Navigate to={`/course-workspace/${data.items[0].id}`} replace />
  }
  if (lecturer && hasNoCourses && data?.total === 0 && !error) {
    return <section className="course-workspace-page">
      <PageHeader eyebrow="Course workspace" title="Your course workspaces"
        description="Select the courses you teach to open their workspaces." />
      <EmptyState icon={<FolderOpen />} title="No courses selected"
        description="Choose course offerings in Manage my courses to access their syllabi and learning outcomes."
        action={<Link className="ui-button ui-button--primary" to="/manage-courses">Manage my courses</Link>} />
    </section>
  }
  return (
    <section className="course-workspace-page">
      <PageHeader
        eyebrow="Course workspace"
        title="Your course workspaces"
        description="Open a course to review its syllabus, manage extracted learning outcomes, and track preparation status."
      />

      <section className="workspace-summary" aria-label="Workspace summary">
        <article><span className="workspace-summary__icon blue"><BookOpenCheck /></span><div><strong>{summary.data?.total ?? '—'}</strong><span>Accessible courses</span></div></article>
        <article><span className="workspace-summary__icon amber"><CircleAlert /></span><div><strong>{summary.data?.attention ?? '—'}</strong><span>Need attention</span></div></article>
        <article><span className="workspace-summary__icon green"><BadgeCheck /></span><div><strong>{summary.data?.confirmed ?? '—'}</strong><span>Fully confirmed</span></div></article>
        <div className="workspace-status-legend"><span><i className="gray" />No syllabus</span><span><i className="blue" />Syllabus uploaded</span><span><i className="amber" />Awaiting review</span><span><i className="green" />Confirmed</span></div>
      </section>

      {summary.error && <p role="alert">{summary.error} <button type="button" onClick={summary.retry}>Retry summary</button></p>}
      <CourseFilters value={filters} onChange={(next) => { setFilters(next); setPage(1) }} resultCount={data?.total} />

      {error ? <p role="alert">{error} <button type="button" onClick={retry}>Try again</button></p>
      : !data ? <p role="status">Loading course workspaces…</p> : data.total ? (
        <><CourseYearGroups courses={data.items} /><Pagination {...data} onPageChange={setPage} /></>
      ) : (
        <EmptyState
          icon={<FolderOpen />}
          title={hasNoCourses ? 'No courses available' : 'No courses match these filters'}
          description={hasNoCourses
            ? 'Create a course offering to add it to the workspace.'
            : 'Clear or adjust the filters to see more course workspaces.'}
          action={hasNoCourses ? <Link className="button primary" to="/course-overview">Course overview</Link> : undefined}
        />
      )}
    </section>
  )
}
