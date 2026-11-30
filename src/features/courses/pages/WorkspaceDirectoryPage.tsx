import { BadgeCheck, BookOpenCheck, CircleAlert, FolderOpen } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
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
  const awaitingAccess = lecturer && profile.hasCompletedOnboarding === false
  const [filters, setFilters] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const load = useCallback(() => awaitingAccess
    ? Promise.resolve({ items: [], total: 0, page, pageSize })
    : api.listCourses({ ...courseQuery(filters), page, pageSize }), [awaitingAccess, filters, page])
  const loadSummary = useCallback(async () => {
    if (awaitingAccess) return { total: 0, confirmed: 0, attention: 0 }
    const count = { page: 1, pageSize: 1 }
    const [all, confirmed, missing, awaiting] = await Promise.all([
      api.listCourses(count), api.listCourses({ ...count, status: 'CONFIRMED' }),
      api.listCourses({ ...count, status: 'NO_SYLLABUS' }), api.listCourses({ ...count, status: 'AWAITING_REVIEW' }),
    ])
    return { total: all.total, confirmed: confirmed.total, attention: missing.total + awaiting.total }
  }, [awaitingAccess])
  const { data, error, retry } = useWorkspaceData(load)
  const summary = useWorkspaceData(loadSummary)
  const hasNoCourses = summary.data?.total === 0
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
        <div className="workspace-status-legend"><span><i className="gray" />No syllabus</span><span><i className="blue" />Syllabus ready</span><span><i className="amber" />Awaiting review</span><span><i className="green" />Confirmed</span></div>
      </section>

      {summary.error && <p role="alert">{summary.error} <button type="button" onClick={summary.retry}>Retry summary</button></p>}
      <CourseFilters value={filters} onChange={(next) => { setFilters(next); setPage(1) }} resultCount={data?.total} />

      {error ? <p role="alert">{error} <button type="button" onClick={retry}>Try again</button></p>
      : !data ? <p role="status">Loading course workspaces…</p> : data.total ? (
        <><CourseYearGroups courses={data.items} /><Pagination {...data} onPageChange={setPage} /></>
      ) : (
        <EmptyState
          icon={<FolderOpen />}
          title={hasNoCourses ? lecturer ? 'No courses assigned' : 'No courses available' : 'No courses match these filters'}
          description={hasNoCourses
            ? lecturer ? 'Contact your program coordinator if you need access to a course.' : 'Create a course offering to add it to the workspace.'
            : 'Clear or adjust the filters to see more course workspaces.'}
          action={hasNoCourses && !lecturer ? <Link className="button primary" to="/course-overview">Course overview</Link> : undefined}
        />
      )}
    </section>
  )
}
