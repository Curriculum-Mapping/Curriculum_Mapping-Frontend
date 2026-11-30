import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Course, CourseInput } from '../../../types/domain'

const termCounts: Record<number, number> = { 1: 2, 2: 3, 3: 2, 4: 1 }

export default function CourseForm({ course, fixedPeriod, onCancel, onSave }: { course?: Course; fixedPeriod?: Partial<CourseInput>; onCancel: () => void; onSave: (input: CourseInput) => Promise<void> }) {
  const [studyYear, setStudyYear] = useState(course?.period.studyYear ?? fixedPeriod?.studyYear ?? 2)
  const [term, setTerm] = useState(course?.period.term ?? fixedPeriod?.term ?? 1)
  const [pending, setPending] = useState(false); const [error, setError] = useState('')
  const periodLocked = Boolean(course)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); setPending(true); setError('')
    try { await onSave({ code: String(data.get('code')).trim(), title: String(data.get('title')).trim(), credits: Number(data.get('credits')), studyHours: Number(data.get('studyHours')), description: String(data.get('description')).trim(), academicYear: String(data.get('academicYear')), studyYear, term }) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to save the course.') } finally { setPending(false) }
  }
  function changeYear(year: number) { setStudyYear(year); if (term > termCounts[year]) setTerm(1) }
  return <form className="form-grid" onSubmit={submit}>
    <label>Course Code <span>*</span><input name="code" defaultValue={course?.code} placeholder="e.g. CS344" required maxLength={32}/></label>
    <label>Course Title <span>*</span><input name="title" defaultValue={course?.title} placeholder="e.g. Cloud Computing & Microservices" required maxLength={191}/></label>
    <div className="form-row three">
      <label>Academic Year<select name="academicYear" defaultValue={course?.period.academicYear ?? fixedPeriod?.academicYear ?? '2026–2027'} disabled={periodLocked}><option>2026–2027</option><option>2025–2026</option></select></label>
      <label>Study Year<select value={studyYear} onChange={(e) => changeYear(Number(e.target.value))} disabled={periodLocked}>{[1,2,3,4].map((year) => <option key={year} value={year}>Year {year}</option>)}</select></label>
      <label>Term<select value={term} onChange={(e) => setTerm(Number(e.target.value))} disabled={periodLocked}>{Array.from({ length: termCounts[studyYear] }, (_, index) => <option key={index+1} value={index+1}>Term {index+1}</option>)}</select></label>
    </div>
    <div className="form-row">
      <label>Credits <span>*</span><input name="credits" type="number" min="1" max="10" step="0.5" defaultValue={course?.credits ?? 3} required/></label>
      <label>Study Hours <span>*</span><input name="studyHours" type="number" min="1" max="300" step="1" defaultValue={course?.studyHours ?? 60} required/></label>
    </div>
    <label>Description <small>Optional</small><textarea name="description" rows={4} maxLength={10000} defaultValue={course?.description} placeholder="Course scope and objectives…"/></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <footer className="modal-actions"><button type="button" className="button secondary" onClick={onCancel}>Cancel</button><button className="button primary" disabled={pending}>{pending ? 'Saving…' : 'Save Course'}</button></footer>
  </form>
}
