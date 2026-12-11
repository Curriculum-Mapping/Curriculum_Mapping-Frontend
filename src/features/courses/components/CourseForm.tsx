import { useState } from 'react'
import type { FormEvent } from 'react'
import { useApp } from '../../../context/AppContext'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import type { CourseInput, CourseMetadata, CourseSummary } from '../../../types/domain'
import { programApi } from '../../majors/api'
import PeriodFields from './PeriodFields'
import '../courses.css'

export default function CourseForm({ course, onCancel, onSave }: {
  course?: Pick<CourseSummary, keyof CourseMetadata | 'period'>
  onCancel: () => void
  onSave: (input: CourseInput) => Promise<void>
}) {
  const { periods } = useApp()
  const majors = useWorkspaceData(programApi.specializations)
  const [period, setPeriod] = useState(course?.period)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const chosenPeriod = period ?? periods[0]
    if (!chosenPeriod || !majors.data || pending) return
    const form = event.currentTarget
    const data = new FormData(form)
    const selectedIds = data.getAll('specializationIds').map(String)
    if (!course && majors.data.length && selectedIds.length === 0) {
      setError('Select at least one major for this course.')
      form.querySelector<HTMLInputElement>('input[name="specializationIds"]')?.focus()
      return
    }
    const originalIds = course?.specializationIds ?? []
    const assignmentsChanged = selectedIds.length !== originalIds.length || selectedIds.some((id) => !originalIds.includes(id))
    setPending(true)
    setError('')
    try {
      await onSave({
        code: String(data.get('code')).trim(), title: String(data.get('title')).trim(),
        credits: Number(data.get('credits')), studyHours: Number(data.get('studyHours')),
        description: String(data.get('description')).trim() || null, academicPeriodId: chosenPeriod.id,
        ...(majors.data.length && (!course || assignmentsChanged) && { specializationIds: selectedIds }),
      })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to save the course.')
    } finally {
      setPending(false)
    }
  }

  return <form className="form-grid" onSubmit={submit}>
    <label>
      <span className="course-field-caption">Course Code&nbsp;<span aria-hidden="true">*</span></span>
      <input name="code" defaultValue={course?.code} placeholder="e.g. CS344" required maxLength={32}/>
    </label>
    <label>
      <span className="course-field-caption">Course Title&nbsp;<span aria-hidden="true">*</span></span>
      <input name="title" defaultValue={course?.title} placeholder="e.g. Cloud Computing & Microservices" required maxLength={191}/>
    </label>
    {majors.error ? <p className="form-error" role="alert">{majors.error}{' '}
      <button type="button" className="button secondary" onClick={majors.retry}>Retry majors</button></p>
      : !majors.data ? <p role="status">Loading majors…</p>
      : majors.data.length > 0 && <fieldset className="course-major-fieldset" disabled={pending}>
        <legend>Majors{!course && ' (required)'}</legend>
        <div className="course-major-options">
          {majors.data.map(({ id, code, name }) => <label key={id}>
            <input type="checkbox" name="specializationIds" value={id} defaultChecked={course?.specializationIds?.includes(id)} />
            <span>{name} ({code})</span>
          </label>)}
        </div>
      </fieldset>}
    <div className="form-row three"><PeriodFields periods={periods.length ? periods : period ? [period] : []} value={period ?? periods[0]} disabled={Boolean(course)} onChange={setPeriod} /></div>
    <div className="form-row">
      <label>
        <span className="course-field-caption">Credits&nbsp;<span aria-hidden="true">*</span></span>
        <input name="credits" type="number" min="1" max="10" step="0.5" defaultValue={course?.credits ?? 3} required/>
      </label>
      <label>
        <span className="course-field-caption">Study Hours&nbsp;<span aria-hidden="true">*</span></span>
        <input name="studyHours" type="number" min="1" max="300" step="1" defaultValue={course?.studyHours ?? 60} required/>
      </label>
    </div>
    <label>Description <small>Optional</small><textarea name="description" rows={4} maxLength={10000} defaultValue={course?.description ?? ''}/></label>
    {!period && !periods.length && <p className="form-error">No academic periods are available.</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <footer className="modal-actions"><button type="button" className="button secondary" disabled={pending} onClick={onCancel}>Cancel</button><button className="button primary" disabled={pending || !majors.data || (!period && !periods.length)}>{pending ? 'Saving…' : 'Save Course'}</button></footer>
  </form>
}
