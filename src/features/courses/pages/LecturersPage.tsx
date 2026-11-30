import { BookOpenCheck, Save, Search, Settings2, UserRoundCheck, UserRoundX, UsersRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyState, Modal, PageHeader } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import type { Course, LecturerOption } from '../../../types/domain'
import { periodLabel } from '../../../utils/courses'
import '../courses.css'

export default function LecturersPage() {
  const { courses, lecturers, assignCoursesToLecturer } = useApp()
  const [query, setQuery] = useState('')
  const [managingId, setManagingId] = useState<string | null>(null)
  const rows = useMemo(() => lecturers.map((lecturer) => ({
    ...lecturer,
    courses: courses.filter((course) => course.lecturers?.some((assigned) => assigned.id === lecturer.id)),
  })), [courses, lecturers])
  const visible = rows.filter((lecturer) => `${lecturer.displayName} ${lecturer.email} ${lecturer.courses.map((course) => `${course.code} ${course.title}`).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()))
  const assignedCount = rows.filter((lecturer) => lecturer.courses.length > 0).length

  return (
    <section className="lecturer-directory-page">
      <PageHeader eyebrow="Program staffing" title="Lecturers" description="View every lecturer in the program and the courses currently assigned to them." />

      <section className="lecturer-directory-summary" aria-label="Lecturer summary">
        <article><span className="lecturer-directory-summary__icon blue"><UsersRound /></span><div><strong>{rows.length}</strong><span>Total lecturers</span></div></article>
        <article><span className="lecturer-directory-summary__icon green"><UserRoundCheck /></span><div><strong>{assignedCount}</strong><span>Assigned to courses</span></div></article>
        <article><span className="lecturer-directory-summary__icon amber"><UserRoundX /></span><div><strong>{rows.length - assignedCount}</strong><span>Not yet assigned</span></div></article>
      </section>

      <section className="lecturer-directory panel">
        <header>
          <div><UsersRound /><span><strong>Lecturer directory</strong><small>{visible.length} of {rows.length} lecturers</small></span></div>
          <label className="lecturer-directory__search"><Search /><span className="sr-only">Search lecturers</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email, or course" /></label>
        </header>
        {visible.length ? <div className="lecturer-directory__list">{visible.map((lecturer) => (
          <article key={lecturer.id}>
            <span className="lecturer-avatar">{initials(lecturer.displayName)}</span>
            <div className="lecturer-directory__identity"><strong>{lecturer.displayName}</strong><small>{lecturer.email}</small></div>
            <div className="lecturer-directory__courses">
              {lecturer.courses.length ? lecturer.courses.map((course) => <span key={course.id}><BookOpenCheck />{course.code}</span>) : <em>Not assigned to a course</em>}
            </div>
            <span className={lecturer.courses.length ? 'lecturer-status assigned' : 'lecturer-status unassigned'}>{lecturer.courses.length ? `${lecturer.courses.length} ${lecturer.courses.length === 1 ? 'course' : 'courses'}` : 'Unassigned'}</span>
            <button type="button" className="button secondary lecturer-directory__manage" onClick={() => setManagingId(lecturer.id)}><Settings2 />Manage courses</button>
          </article>
        ))}</div> : <EmptyState compact icon={<UsersRound />} title="No lecturers match" description="Try another name, email address, or course code." />}
      </section>
      {managingId && (() => {
        const lecturer = rows.find((item) => item.id === managingId)
        return lecturer ? <LecturerCoursesModal key={lecturer.id} lecturer={lecturer} courses={courses} onClose={() => setManagingId(null)} onSave={(courseIds) => assignCoursesToLecturer(lecturer.id, courseIds)} /> : null
      })()}
    </section>
  )
}

function LecturerCoursesModal({ lecturer, courses, onClose, onSave }: {
  lecturer: LecturerOption & { courses: Course[] }
  courses: Course[]
  onClose: () => void
  onSave: (courseIds: string[]) => Promise<void>
}) {
  const [selected, setSelected] = useState(() => new Set(lecturer.courses.map((course) => course.id)))
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const visible = courses.filter((course) => `${course.code} ${course.title} ${periodLabel(course)}`.toLowerCase().includes(query.trim().toLowerCase()))

  function toggle(courseId: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(courseId)) next.delete(courseId)
      else next.add(courseId)
      return next
    })
  }

  async function save() {
    if (!selected.size) return setError('Select at least one course. Every lecturer must belong to a course.')
    setSaving(true)
    setError('')
    try {
      await onSave([...selected])
      onClose()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to update course assignments.')
    } finally {
      setSaving(false)
    }
  }

  return <Modal title={`Manage courses - ${lecturer.displayName}`} onClose={onClose}>
    <div className="lecturer-course-manager">
      <header><span className="lecturer-avatar">{initials(lecturer.displayName)}</span><div><strong>{lecturer.displayName}</strong><small>{lecturer.email}</small></div><em>{selected.size} selected</em></header>
      <label className="lecturer-search"><Search /><span className="sr-only">Search courses</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by course code, title, or period" /></label>
      <div className="lecturer-course-manager__list">
        {visible.map((course) => <label key={course.id} className={selected.has(course.id) ? 'selected' : ''}><input type="checkbox" checked={selected.has(course.id)} onChange={() => toggle(course.id)} /><span><strong>{course.code} · {course.title}</strong><small>{periodLabel(course)}</small></span></label>)}
        {!visible.length && <p>No courses match this search.</p>}
      </div>
      <p className="lecturer-assignment__note">A lecturer must be assigned to at least one course before you save.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer><button type="button" className="button secondary" onClick={onClose} disabled={saving}>Cancel</button><button type="button" className="button primary" onClick={() => void save()} disabled={saving}><Save />{saving ? 'Saving...' : 'Save assignments'}</button></footer>
    </div>
  </Modal>
}

function initials(name: string) {
  return name.split(/\s+/).map((word) => word[0]).slice(0, 2).join('')
}
