import { BadgeCheck, Building2, CalendarDays, FileCheck2, Layers3, ListChecks, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button, EmptyState, Modal, PageHeader, Pagination } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import { api } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import type { AcademicPeriodInput, CourseInput, CourseSummary } from '../../../types/domain'
import { courseQuery, emptyFilters, periodLabel } from '../../../utils/courses'
import AcademicPeriodForm from '../components/AcademicPeriodForm'
import CourseFilters from '../components/CourseFilters'
import CourseForm from '../components/CourseForm'
import CourseYearGroups from '../components/CourseYearGroups'
import CourseCardMenu from '../components/CourseCardMenu'
import DeleteCourseDialog from '../components/DeleteCourseDialog'

export default function CoursesOverviewPage() {
  const pageSize = 9
  const { invalidate, periods, retryPeriods } = useApp()
  const [filters, setFilters] = useState(emptyFilters)
  const [modal, setModal] = useState<'course' | 'period'>()
  const [courseAction, setCourseAction] = useState<{ type: 'edit' | 'delete'; course: CourseSummary }>()
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const load = useCallback(async (signal: AbortSignal) => {
    const query = courseQuery(filters)
    const [courses, overview] = await Promise.all([
      api.listCourses({ ...query, sort: 'studyYear', page, pageSize }, signal), api.overview(query, signal),
    ])
    return { courses, overview }
  }, [filters, page])
  const { data, error, retry } = useWorkspaceData(load)
  const lecturers = useWorkspaceData(api.lecturers)
  const metrics = data?.overview
  const total = metrics?.totalCourses ?? 0
  const syllabusCount = metrics?.withSyllabus ?? 0
  const confirmedCount = metrics?.withConfirmedClos ?? 0
  const outcomeCount = metrics?.confirmedCloCount ?? 0
  const percentage = (value: number) => total ? Math.round(value / total * 100) : 0

  async function save(input: CourseInput) {
    await api.createCourse(input)
    invalidate()
    setModal(undefined)
  }

  async function savePeriod(input: AcademicPeriodInput) {
    const period = await api.createAcademicPeriod(input)
    retryPeriods()
    setModal(undefined)
    setStatus(`Academic period created. ${periodLabel({ period })}`)
  }

  async function editCourse(course: CourseSummary, { code, title, credits, studyHours, description, specializationIds }: CourseInput) {
    await api.updateCourse(course.id, { code, title, credits, studyHours, description, specializationIds })
    setCourseAction(undefined)
    setStatus(`${code} updated.`)
    invalidate()
  }

  function courseDeleted(course: CourseSummary) {
    const lastPage = Math.max(1, Math.ceil(((data?.courses.total ?? 1) - 1) / pageSize))
    setPage((previous) => Math.min(previous, lastPage))
    setCourseAction(undefined)
    setStatus(`${course.code} deleted.`)
    invalidate()
  }

  return (
    <>
      <section className="page-stack course-overview-page">
        <PageHeader
          eyebrow="Program overview"
          title="Curriculum Courses Overview"
          description="Track syllabus availability and Course Learning Outcome preparation across academic periods."
          action={<div className="workspace-section-actions">
            <Link className="button secondary" to="/mapper" state={{ openPloCatalog: true }}>Manage PLOs</Link>
            <Link className="button secondary" to="/course-overview/new-major"><Building2 /> New major</Link>
            <Button variant="secondary" onClick={() => { setStatus(''); setModal('period') }}><CalendarDays />New academic period</Button>
            <Button disabled={!periods.length} onClick={() => { setStatus(''); setModal('course') }}><Plus />New Course</Button>
          </div>}
        />
        {status && <p role="status">{status}</p>}
        <div className="metric-grid">
          <Metric icon={<Layers3 />} label="Total courses" value={metrics ? String(total) : '—'} note="in current selection" tone="blue" />
          <Metric icon={<FileCheck2 />} label="Syllabus availability" value={metrics ? `${syllabusCount} (${percentage(syllabusCount)}%)` : "—"} note="courses with syllabus" tone="indigo" />
          <Metric icon={<BadgeCheck />} label="CLO review completion" value={metrics ? `${confirmedCount} (${percentage(confirmedCount)}%)` : "—"} note="confirmed courses" tone="green" />
          <Metric icon={<CalendarDays />} label="Distinct terms" value={metrics ? String(metrics.distinctTermCount) : "—"} note="in current selection" tone="indigo" />
          <Metric icon={<ListChecks />} label="Confirmed CLOs" value={metrics ? String(outcomeCount) : "—"} note="reviewed outcomes" tone="cyan" />
        </div>
        {metrics && <section className="pipeline panel">
          <header><strong>Preparation Pipeline Progression</strong><span>{total} course offerings</span></header>
          <div className="pipeline-bar">
            <i style={{ width: `${percentage(confirmedCount)}%` }} />
            <i style={{ width: `${percentage(metrics?.byStatus.AWAITING_REVIEW ?? 0)}%` }} />
            <i style={{ width: `${percentage(metrics?.byStatus.SYLLABUS_READY ?? 0)}%` }} />
          </div>
          <div className="pipeline-legend"><span className="green">Confirmed</span><span className="amber">Awaiting review</span><span className="blue">Syllabus uploaded</span><span>No syllabus</span></div>
        </section>}
        <CourseFilters value={filters} onChange={(next) => { setFilters(next); setPage(1) }}
          resultCount={data?.courses.total} lecturers={lecturers.data} />
        {lecturers.error && <p role="alert">{lecturers.error}{' '}<Button variant="secondary" onClick={lecturers.retry}>Retry lecturers</Button></p>}
        {error ? <p role="alert">{error} <button type="button" onClick={retry}>Try again</button></p>
        : !data ? <p role="status">Loading courses…</p> : data.courses.total ? (
          <><CourseYearGroups courses={data.courses.items} section="/course-overview" actions={(course) =>
            <CourseCardMenu code={course.code}
              onEdit={() => { setStatus(''); setCourseAction({ type: 'edit', course }) }}
              onDelete={() => { setStatus(''); setCourseAction({ type: 'delete', course }) }} />
          } /><Pagination {...data.courses} onPageChange={setPage} /></>
        ) : Object.values(courseQuery(filters)).some(Boolean)
          ? <EmptyState icon={<Layers3 />} title="No courses match" description="Try clearing one or more filters." />
          : <EmptyState icon={<Layers3 />} title="No courses available" description="Create a course offering to get started." />}
      </section>
      {modal === 'course' && <Modal title="Create New Curriculum Course" onClose={() => setModal(undefined)}><CourseForm onCancel={() => setModal(undefined)} onSave={save} /></Modal>}
      {modal === 'period' && <Modal title="New academic period" onClose={() => setModal(undefined)}><AcademicPeriodForm onCancel={() => setModal(undefined)} onSave={savePeriod} /></Modal>}
      {courseAction?.type === 'edit' && <Modal title={`Edit ${courseAction.course.code}`} onClose={() => setCourseAction(undefined)}>
        <CourseForm course={courseAction.course} onCancel={() => setCourseAction(undefined)}
          onSave={(input) => editCourse(courseAction.course, input)} />
      </Modal>}
      {courseAction?.type === 'delete' && <DeleteCourseDialog course={courseAction.course} onCancel={() => setCourseAction(undefined)}
        onDeleted={() => courseDeleted(courseAction.course)} />}
    </>
  )
}

function Metric({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: string; note: string; tone: string }) {
  return <article className={`metric-card ${tone}`}><header><span>{label}</span><i>{icon}</i></header><strong>{value}</strong><small>{note}</small></article>
}
