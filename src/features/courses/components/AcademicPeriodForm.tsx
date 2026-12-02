import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../../../components/ui'
import type { AcademicPeriodInput } from '../../../types/domain'

const termsPerStudyYear = [2, 3, 2, 1]

export default function AcademicPeriodForm({ onCancel, onSave }: {
  onCancel: () => void
  onSave: (input: AcademicPeriodInput) => Promise<void>
}) {
  const [studyYear, setStudyYear] = useState(1)
  const [term, setTerm] = useState(1)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const data = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    try {
      await onSave({ startYear: Number(data.get('startYear')), studyYear, term })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not create the academic period.')
    } finally {
      setPending(false)
    }
  }

  return <form className="form-grid" onSubmit={submit}>
    <label>Academic year start
      <input name="startYear" type="number" min={1000} max={9998} step={1} placeholder="e.g. 2027" required disabled={pending} />
      <small>Enter 2027 for academic year 2027–2028.</small>
    </label>
    <div className="form-row">
      <label>Study year<select value={studyYear} disabled={pending} onChange={(event) => {
        const next = Number(event.target.value)
        setStudyYear(next)
        setTerm((current) => Math.min(current, termsPerStudyYear[next - 1]))
      }}>
        {termsPerStudyYear.map((_, index) => <option key={index} value={index + 1}>Year {index + 1}</option>)}
      </select></label>
      <label>Term<select value={term} disabled={pending} onChange={(event) => setTerm(Number(event.target.value))}>
        {Array.from({ length: termsPerStudyYear[studyYear - 1] }, (_, index) => <option key={index} value={index + 1}>Term {index + 1}</option>)}
      </select></label>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <footer className="modal-actions">
      <Button variant="secondary" disabled={pending} onClick={onCancel}>Cancel</Button>
      <Button type="submit" disabled={pending}>{pending ? 'Creating…' : 'Create academic period'}</Button>
    </footer>
  </form>
}
