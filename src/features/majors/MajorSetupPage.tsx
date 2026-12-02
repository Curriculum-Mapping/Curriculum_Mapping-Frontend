import { ArrowLeft, Building2, Check, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { Button, PageHeader } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import { request } from '../auth/api'
import './majorSetup.css'

type SetupResult = {
  major: { id: string; name: string; code: string }
  coordinatorEmail: string
  ploCount: number
}

export default function MajorSetupPage() {
  const { profile } = useApp()
  const [rows, setRows] = useState<number[]>([])
  const nextRow = useRef(0)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<SetupResult>()

  function addPlo() {
    const id = nextRow.current++
    setRows((previous) => [...previous, id])
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const text = (name: string) => String(fields.get(name) ?? '')
    setPending(true)
    setError('')
    try {
      const created = await request<SetupResult>('/majors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: text('majorName'), code: text('majorCode'),
          coordinator: { displayName: text('coordinatorName'), email: text('email'), password: text('password') },
          plos: rows.map((id) => ({ code: text(`code-${id}`), statement: text(`statement-${id}`) })),
        }),
      })
      form.reset()
      setResult(created)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not create the major.')
    } finally {
      setPending(false)
    }
  }

  return <section className="page-stack major-setup">
    <PageHeader title="Set up a major" eyebrow={profile?.program.name ?? ''}
      description="Create a major, its coordinator account, and any initial Program Learning Outcomes."
      action={<Link className="button secondary" to="/course-overview"><ArrowLeft /> Courses Overview</Link>} />
    {result ? <section className="panel major-setup-panel major-setup-result" aria-labelledby="created-major">
      <h2 id="created-major"><Check aria-hidden="true" /> {result.major.name} created</h2>
      <p role="status">{result.major.code} · {result.ploCount} {result.ploCount === 1 ? 'PLO saved' : 'PLOs saved'}</p>
      <p>Sign in with <strong>{result.coordinatorEmail}</strong> to manage {result.major.name} courses and PLOs.</p>
      <p>Your current workspace is {profile?.program.name}.</p>
    </section> : <form onSubmit={(event) => void submit(event)} className="form-grid">
      <div className="major-setup-layout">
        <section className="panel major-setup-panel form-grid" aria-labelledby="major-details">
          <h2 id="major-details"><Building2 aria-hidden="true" /> Major details</h2>
          <fieldset className="major-setup-fields form-grid" disabled={pending}>
            <div className="major-setup-pair">
              <label>Major name<input name="majorName" placeholder="Business" maxLength={191} required /></label>
              <label>Major code<input name="majorCode" placeholder="BUS" maxLength={32} required /></label>
            </div>
            <h3>Coordinator account</h3>
            <label>Coordinator name<input name="coordinatorName" maxLength={191} required /></label>
            <label>Coordinator email<input name="email" type="email" maxLength={254} autoComplete="off" required /></label>
            <label>Initial password<input name="password" type="password" minLength={12} maxLength={1024} autoComplete="new-password" required />
              <small>Use at least 12 characters.</small></label>
          </fieldset>
        </section>
        <section className="panel major-setup-panel form-grid" aria-labelledby="initial-plos">
          <header className="major-setup-toolbar"><h2 id="initial-plos">Initial PLOs</h2>
            <Button variant="secondary" disabled={pending} onClick={addPlo}><Plus /> Add PLO</Button></header>
          {rows.length === 0 && <p className="major-setup-muted">Optional. The new coordinator can add more PLOs in Mapper.</p>}
          {rows.map((id, index) => <fieldset className="major-setup-plo form-grid" key={id} disabled={pending}>
            <legend>Outcome {index + 1}</legend>
            <div className="major-setup-toolbar">
              <label>PLO code<input name={`code-${id}`} placeholder={`PLO ${index + 1}`} maxLength={32} required /></label>
              <Button variant="secondary" aria-label={`Remove outcome ${index + 1}`}
                onClick={() => setRows((previous) => previous.filter((row) => row !== id))}><Trash2 /></Button>
            </div>
            <label>PLO statement<textarea name={`statement-${id}`} rows={3} maxLength={4000} required /></label>
          </fieldset>)}
        </section>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="major-setup-actions">
        <Button type="submit" disabled={pending}>{pending ? 'Creating major…' : 'Create major'}</Button>
      </footer>
    </form>}
  </section>
}
