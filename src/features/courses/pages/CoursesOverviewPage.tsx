import { BadgeCheck, FileCheck2, Layers3, ListChecks, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import { Button, EmptyState, Modal, PageHeader, Pagination } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import { api, listAllCourses } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import type { CourseInput } from '../../../types/domain'
import { courseQuery, emptyFilters, summarizeCourses } from '../../../utils/courses'
import CourseFilters from '../components/CourseFilters'
import CourseForm from '../components/CourseForm'
import CourseYearGroups from '../components/CourseYearGroups'

export default function CoursesOverviewPage() {
  const pageSize = 9
  const { profile, invalidate } = useApp()
  const coordinator = profile?.role === 'PROGRAM_COORDINATOR'
  const awaitingAccess = profile?.role === 'LECTURER' && profile.hasCompletedOnboarding === false
  const hasAssignedCourses = Boolean(profile?.courseIds.length)
  const [filters, setFilters] = useState(emptyFilters)
  const [modalOpen, setModalOpen] = useState(false)
  const [page, setPage] = useState(1)
  const load = useCallback(async () => {
    const query = courseQuery(filters)
    if (!coordinator) {
      const assigned = awaitingAccess ? [] : await listAllCourses(query)
      return {
        courses: { items: assigned.slice((page - 1) * pageSize, page * pageSize), total: assigned.length, page, pageSize },
        overview: summarizeCourses(assigned),
      }
    }
    const [courses, overview] = await Promise.all([api.listCourses({ ...query, page, pageSize }), api.overview(query)])
    return { courses, overview }
  }, [filters, page, coordinator, awaitingAccess])
  const { data, error, retry } = useWorkspaceData(load)
  const metrics = data?.overview
  const total = metrics?.totalCourses ?? 0
  const syllabusCount = metrics?.withSyllabus ?? 0
  const confirmedCount = metrics?.withConfirmedClos ?? 0
  const outcomeCount = metrics?.confirmedCloCount ?? 0
  const percentage = (value: number) => total ? Math.round(value / total * 100) : 0

  async function save(input: CourseInput) {
    await api.createCourse(input)
    invalidate()
    setModalOpen(false)
  }

  return (
    <>
      <section className="page-stack">
        <PageHeader
          eyebrow={coordinator ? 'Program overview' : 'Assigned courses'}
          title="Curriculum Courses Overview"
          description="Track syllabus availability and Course Learning Outcome preparation across academic periods."
          action={coordinator ? <Button onClick={() => setModalOpen(true)}><Plus />New Course</Button> : undefined}
        />
        <div className="metric-grid">
          <Metric icon={<Layers3 />} label="Total courses" value={metrics ? String(total) : '—'} note="in current selection" tone="blue" />
          <Metric icon={<FileCheck2 />} label="Syllabus availability" value={`${syllabusCount} (${percentage(syllabusCount)}%)`} note="courses with syllabus" tone="indigo" />
          <Metric icon={<BadgeCheck />} label="CLO review completion" value={`${confirmedCount} (${percentage(confirmedCount)}%)`} note="confirmed courses" tone="green" />
          <Metric icon={<ListChecks />} label="Confirmed CLOs" value={String(outcomeCount)} note="reviewed outcomes" tone="cyan" />
        </div>
        <section className="pipeline panel">
          <header><strong>Preparation Pipeline Progression</strong><span>{total} course offerings</span></header>
          <div className="pipeline-bar">
            <i style={{ width: `${percentage(confirmedCount)}%` }} />
            <i style={{ width: `${percentage(metrics?.byStatus.AWAITING_REVIEW ?? 0)}%` }} />
            <i style={{ width: `${percentage(metrics?.byStatus.SYLLABUS_READY ?? 0)}%` }} />
          </div>
          <div className="pipeline-legend"><span className="green">Confirmed</span><span className="amber">Awaiting review</span><span className="blue">Syllabus ready</span><span>No syllabus</span></div>
        </section>
        <CourseFilters value={filters} onChange={(next) => { setFilters(next); setPage(1) }} resultCount={data?.courses.total} />
        {error ? <p role="alert">{error} <button type="button" onClick={retry}>Try again</button></p>
        : !data ? <p role="status">Loading courses…</p> : data.courses.total ? (
          <><CourseYearGroups courses={data.courses.items} /><Pagination {...data.courses} onPageChange={setPage} /></>
        ) : !coordinator && (awaitingAccess || !hasAssignedCourses)
          ? <EmptyState icon={<Layers3 />} title="No courses assigned" description="Contact your program coordinator if you need access to a course." />
          : <EmptyState icon={<Layers3 />} title="No courses match" description="Try clearing one or more filters." />}
      </section>
      {coordinator && modalOpen && <Modal title="Create New Curriculum Course" onClose={() => setModalOpen(false)}><CourseForm onCancel={() => setModalOpen(false)} onSave={save} /></Modal>}
    </>
  )
}

function Metric({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: string; note: string; tone: string }) {
  return <article className={`metric-card ${tone}`}><header><span>{label}</span><i>{icon}</i></header><strong>{value}</strong><small>{note}</small></article>
}
