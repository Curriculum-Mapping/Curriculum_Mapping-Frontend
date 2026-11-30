import { BadgeCheck, FileCheck2, Layers3, ListChecks, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Button, EmptyState, Modal, PageHeader, Pagination } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import type { CourseInput } from '../../../types/domain'
import { confirmedCloCount, emptyFilters, filterCourses } from '../../../utils/courses'
import CourseFilters from '../components/CourseFilters'
import CourseForm from '../components/CourseForm'
import CourseYearGroups from '../components/CourseYearGroups'

export default function CoursesOverviewPage() {
  const pageSize = 9
  const { courses, createCourse } = useApp()
  const [filters, setFilters] = useState(emptyFilters)
  const [modalOpen, setModalOpen] = useState(false)
  const [page, setPage] = useState(1)
  const visible = useMemo(() => filterCourses(courses, filters), [courses, filters])
  const pageCourses = visible.slice((page - 1) * pageSize, page * pageSize)
  const syllabusCount = visible.filter((course) => course.syllabus).length
  const confirmedCount = visible.filter((course) => course.status === 'CONFIRMED').length
  const outcomeCount = visible.reduce((sum, course) => sum + confirmedCloCount(course), 0)
  const percentage = (value: number) => visible.length ? Math.round(value / visible.length * 100) : 0

  async function save(input: CourseInput) {
    await createCourse(input)
    setModalOpen(false)
  }

  return (
    <>
      <section className="page-stack">
        <PageHeader
          eyebrow="Program overview"
          title="Curriculum Courses Overview"
          description="Track syllabus availability and Course Learning Outcome preparation across academic periods."
          action={<Button onClick={() => setModalOpen(true)}><Plus />New Course</Button>}
        />
        <div className="metric-grid">
          <Metric icon={<Layers3 />} label="Total courses" value={String(visible.length)} note="in current selection" tone="blue" />
          <Metric icon={<FileCheck2 />} label="Syllabus availability" value={`${syllabusCount} (${percentage(syllabusCount)}%)`} note="courses with syllabus" tone="indigo" />
          <Metric icon={<BadgeCheck />} label="CLO review completion" value={`${confirmedCount} (${percentage(confirmedCount)}%)`} note="confirmed courses" tone="green" />
          <Metric icon={<ListChecks />} label="Confirmed CLOs" value={String(outcomeCount)} note="reviewed outcomes" tone="cyan" />
        </div>
        <section className="pipeline panel">
          <header><strong>Preparation Pipeline Progression</strong><span>{visible.length} course offerings</span></header>
          <div className="pipeline-bar">
            <i style={{ width: `${percentage(confirmedCount)}%` }} />
            <i style={{ width: `${percentage(visible.filter((course) => course.status === 'AWAITING_REVIEW').length)}%` }} />
            <i style={{ width: `${percentage(visible.filter((course) => course.status === 'SYLLABUS_READY').length)}%` }} />
          </div>
          <div className="pipeline-legend"><span className="green">Confirmed</span><span className="amber">Awaiting review</span><span className="blue">Syllabus ready</span><span>No syllabus</span></div>
        </section>
        <CourseFilters value={filters} onChange={(next) => { setFilters(next); setPage(1) }} resultCount={visible.length} />
        {visible.length ? (
          <><CourseYearGroups courses={pageCourses} /><Pagination page={page} pageSize={pageSize} total={visible.length} onPageChange={setPage} /></>
        ) : <EmptyState icon={<Layers3 />} title="No courses match" description="Try clearing one or more filters." />}
      </section>
      {modalOpen && <Modal title="Create New Curriculum Course" onClose={() => setModalOpen(false)}><CourseForm onCancel={() => setModalOpen(false)} onSave={save} /></Modal>}
    </>
  )
}

function Metric({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: string; note: string; tone: string }) {
  return <article className={`metric-card ${tone}`}><header><span>{label}</span><i>{icon}</i></header><strong>{value}</strong><small>{note}</small></article>
}
