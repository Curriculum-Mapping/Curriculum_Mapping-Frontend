import { BookOpenCheck, CalendarDays, Plus, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, EmptyState, Modal, PageHeader } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import { api, listAllCourses } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import { WorkspaceError } from '../../../services/workspaceService'
import type { CourseOption } from '../../../services/workspaceService'
import type { AcademicPeriod, CourseInput } from '../../../types/domain'
import CourseForm from '../components/CourseForm'
import PeriodFields from '../components/PeriodFields'
import '../courses.css'

type Row = { id: number; periodId: string; courseId: string; course?: CourseOption; refresh: number }
let nextRowId = 0
const newRow = (periodId = '', course?: CourseOption): Row => ({
  id: nextRowId++, periodId, courseId: course?.id ?? '', course, refresh: 0,
})

export default function LecturerSetupPage({ manage = false }: { manage?: boolean }) {
  const load = useCallback(async (signal: AbortSignal) => {
    const [periods, selection, courses] = await Promise.all([
      api.academicPeriods(signal), api.selections(signal), manage ? listAllCourses({}, signal) : Promise.resolve([]),
    ])
    const byId = new Map(courses.map((course) => [course.id, course]))
    const rows = manage ? selection.courseIds.map((id) => {
      const course = byId.get(id)
      return { ...newRow(course?.period.id, course), courseId: id }
    }) : periods.slice(0, 1).map(({ id }) => newRow(id))
    return { periods, rows }
  }, [manage])
  const { data, error, retry } = useWorkspaceData(load, false)
  return <section className="setup-page">
    <PageHeader eyebrow="Lecturer course access" title={manage ? 'Manage my courses' : 'Choose your courses'}
      description={manage ? 'Update the course offerings available in your workspace.' : 'Select at least one course offering to open your workspace.'} />
    {error ? <p role="alert">{error} <Button variant="secondary" onClick={retry}>Try again</Button></p>
      : data ? <SelectionForm key={String(manage)} manage={manage} periods={data.periods} initialRows={data.rows} />
        : <p role="status">Loading course selections…</p>}
  </section>
}

function SelectionForm({ manage, periods, initialRows }: { manage: boolean; periods: AcademicPeriod[]; initialRows: Row[] }) {
  const { selectionSaved } = useApp()
  const navigate = useNavigate()
  const [rows, setRows] = useState(initialRows)
  const [modalId, setModalId] = useState<number>()
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const modalRow = rows.find(({ id }) => id === modalId)
  const modalPeriod = periods.find(({ id }) => id === modalRow?.periodId)

  function update(id: number, patch: Partial<Row>) {
    setRows((old) => old.map((row) => row.id === id ? { ...row, ...patch } : row))
    setErrors((old) => ({ ...old, [id]: '' }))
  }

  async function createCourse(input: CourseInput) {
    if (!modalRow || !modalPeriod) return
    try {
      const course = await api.createCourse(input)
      update(modalRow.id, { courseId: course.id, course, refresh: modalRow.refresh + 1 })
      setModalId(undefined)
    } catch (failure) {
      if (failure instanceof WorkspaceError && failure.status === 409) {
        update(modalRow.id, { refresh: modalRow.refresh + 1 })
        throw new Error(failure.message + ' Close this form to choose the existing offering from the refreshed list.', { cause: failure })
      }
      throw failure
    }
  }

  async function submit() {
    if (pending || modalId !== undefined) return
    setError('')
    const next: Record<number, string> = {}
    for (const row of rows) {
      if (!row.periodId || !row.courseId) next[row.id] = 'Choose a period and course, or remove this row.'
      else if (rows.some((other) => other.id !== row.id && other.courseId === row.courseId)) next[row.id] = 'This course appears more than once.'
    }
    setErrors(next)
    if (Object.keys(next).length) return
    if (!manage && rows.length === 0) {
      setError('Select at least one course to continue.')
      return
    }
    setPending(true)
    try {
      selectionSaved(await api.saveSelections(rows.map(({ courseId }) => courseId)))
      navigate('/course-workspace', { replace: true })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save your courses.')
    } finally {
      setPending(false)
    }
  }

  const noPeriods = periods.length === 0

  return <>
    {noPeriods && <EmptyState compact icon={<CalendarDays />} title="No academic periods available"
      description="Course selection will be available when academic periods have been set up." />}
    {!noPeriods && !rows.length && <EmptyState compact icon={<BookOpenCheck />} title="No course offerings selected"
      description={manage ? 'Add a course or save an empty selection.' : 'Add a course to continue setup.'} />}
    {rows.length > 0 && <div className="selection-list">
      {rows.map((row, index) => <SelectionRow key={row.id} row={row} index={index} periods={periods}
        disabled={pending || modalId !== undefined} error={errors[row.id]}
        onUpdate={(patch) => update(row.id, patch)} onCreate={() => setModalId(row.id)}
        onRemove={() => setRows((old) => old.filter(({ id }) => id !== row.id))} />)}
    </div>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <footer className="setup-actions">
      <Button variant="secondary" disabled={pending || noPeriods}
        onClick={() => setRows((old) => [...old, newRow(periods[0]?.id)])}><Plus />Add course</Button>
      <Button disabled={pending || (!manage && noPeriods)} onClick={() => void submit()}>{pending ? 'Saving…' : manage ? 'Save courses' : 'Save and continue'}</Button>
    </footer>
    {modalPeriod && <Modal title="Create New Curriculum Course" onClose={() => setModalId(undefined)}>
      <CourseForm fixedPeriod={modalPeriod} onCancel={() => setModalId(undefined)} onSave={createCourse} />
    </Modal>}
  </>
}

function SelectionRow({ row, index, periods, disabled, error, onUpdate, onCreate, onRemove }: {
  row: Row; index: number; periods: AcademicPeriod[]; disabled: boolean; error?: string
  onUpdate: (patch: Partial<Row>) => void; onCreate: () => void; onRemove: () => void
}) {
  const { periodId, refresh } = row
  const period = periods.find(({ id }) => id === periodId)
  const load = useCallback((signal: AbortSignal) => periodId ? api.courseOptions(periodId, signal) : Promise.resolve([]), [periodId])
  const options = useWorkspaceData(load, false, refresh)
  const available = options.data ?? []
  return <article className="selection-row">
    <header className="row-title"><strong>Course selection {index + 1}</strong>
      <Button variant="secondary" disabled={disabled} onClick={onRemove} aria-label={`Remove course selection ${index + 1}`}><Trash2 />Remove</Button>
    </header>
    <div className="form-row three"><PeriodFields periods={periods} value={period ?? periods[0]} disabled={disabled}
      onChange={(next) => onUpdate({ periodId: next.id, courseId: '', course: undefined })} /></div>
    <label>Course offering<select value={row.courseId} disabled={disabled || !options.data} onChange={(event) => {
      const course = available.find(({ id }) => id === event.target.value)
      onUpdate({ courseId: course?.id ?? '', course })
    }}>
      <option value="">{options.error ? 'Course offerings unavailable' : options.data
        ? (available.length ? 'Choose a course' : 'No offerings in this period') : 'Loading course offerings…'}</option>
      {row.courseId && !available.some(({ id }) => id === row.courseId) &&
        <option value={row.courseId}>{row.course ? `${row.course.code} · ${row.course.title}` : 'Course unavailable'}</option>}
      {available.map(({ id, code, title }) => <option key={id} value={id}>{code} · {title}</option>)}
    </select></label>
    {options.error && <p role="alert">{options.error} <Button variant="secondary" onClick={options.retry}>Retry courses</Button></p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <Button variant="secondary" disabled={disabled || !period} onClick={onCreate}><Plus />Create course</Button>
  </article>
}
