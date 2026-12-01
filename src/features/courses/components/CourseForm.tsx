import { useState } from 'react'
import type { FormEvent } from 'react'
import { useApp } from '../../../context/AppContext'
import type { AcademicPeriod, Course, CourseInput } from '../../../types/domain'
import PeriodFields from './PeriodFields'

export default function CourseForm({ course, fixedPeriod, onCancel, onSave }: {
  course?: Course
  fixedPeriod?: AcademicPeriod
  onCancel: () => void
  onSave: (input: CourseInput) => Promise<void>
}) {
  const { periods } = useApp()
  const [period, setPeriod] = useState(course?.period ?? fixedPeriod)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const chosenPeriod = period ?? periods[0]
    if (!chosenPeriod || pending) return
    const data = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    try {
      await onSave({
        code: String(data.get('code')).trim(), title: String(data.get('title')).trim(),
        credits: Number(data.get('credits')), studyHours: Number(data.get('studyHours')),
        description: String(data.get('description')).trim() || null, academicPeriodId: chosenPeriod.id,
      })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to save the course.')
    } finally {
      setPending(false)
    }
  }

  return <form className="form-grid" onSubmit={submit}>
    <label>Course Code <span>*</span><input name="code" defaultValue={course?.code} placeholder="e.g. CS344" required maxLength={32}/></label>
    <label>Course Title <span>*</span><input name="title" defaultValue={course?.title} placeholder="e.g. Cloud Computing & Microservices" required maxLength={191}/></label>
    <div className="form-row three"><PeriodFields periods={periods.length ? periods : period ? [period] : []} value={period ?? periods[0]} disabled={Boolean(course || fixedPeriod)} onChange={setPeriod} /></div>
    <div className="form-row">
      <label>Credits <span>*</span><input name="credits" type="number" min="1" max="10" step="0.5" defaultValue={course?.credits ?? 3} required/></label>
      <label>Study Hours <span>*</span><input name="studyHours" type="number" min="1" max="300" step="1" defaultValue={course?.studyHours ?? 60} required/></label>
    </div>
    <label>Description <small>Optional</small><textarea name="description" rows={4} maxLength={10000} defaultValue={course?.description ?? ''}/></label>
    {!period && !periods.length && <p className="form-error">No academic periods are available.</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <footer className="modal-actions"><button type="button" className="button secondary" disabled={pending} onClick={onCancel}>Cancel</button><button className="button primary" disabled={pending || (!period && !periods.length)}>{pending ? 'Saving…' : 'Save Course'}</button></footer>
  </form>
}
