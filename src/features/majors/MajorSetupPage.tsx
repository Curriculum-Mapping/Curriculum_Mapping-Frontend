import { Building2, Check, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { Button, PageHeader } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import { programApi } from './api'
import type { Specialization } from './api'
import './majorSetup.css'

type SetupResult = {
  scope: Specialization
  coordinatorEmail?: string
  ploCount: number
}

export default function MajorSetupPage({ degreeProgram = false }: { degreeProgram?: boolean }) {
  const { profile, invalidate } = useApp()
  const [rows, setRows] = useState<number[]>([])
  const nextRow = useRef(0)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<SetupResult>()
  const scopeLabel = degreeProgram ? 'degree program' : 'major'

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
      const input = {
        name: text('name'), code: text('code'),
        plos: rows.map((id) => ({ code: text(`code-${id}`), statement: text(`statement-${id}`) })),
      }
      if (degreeProgram) {
        const { major, coordinatorEmail, ploCount } = await programApi.createDegreeProgram({ ...input,
          coordinator: { displayName: text('coordinatorName'), email: text('email'), password: text('password') },
        })
        setResult({ scope: major, coordinatorEmail, ploCount })
      } else {
        const scope = await programApi.createSpecialization(input)
        setResult({ scope, ploCount: input.plos.length })
        invalidate()
      }
      setRows([])
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : `Could not create the ${scopeLabel}.`)
    } finally {
      setPending(false)
    }
  }

  return <section className="page-stack major-setup">
    <PageHeader title={degreeProgram ? 'Set up a degree program' : 'Set up a major'} eyebrow={profile?.program.name ?? ''}
      description={degreeProgram ? 'Create a degree program, its coordinator account, and optional program-level PLOs.'
        : 'Create a major in your degree program and add its initial PLOs.'}
      action={<Link className="button secondary" to="/course-overview">Courses Overview</Link>} />
    {result ? <section className="panel major-setup-panel major-setup-result" aria-labelledby="created-major">
      <h2 id="created-major"><Check aria-hidden="true" /> {result.scope.name} created</h2>
      <p role="status">{result.scope.code} · {result.ploCount} {result.ploCount === 1 ? 'PLO saved' : 'PLOs saved'}</p>
      {degreeProgram ? <p>Sign in with <strong>{result.coordinatorEmail}</strong> to manage {result.scope.name} courses and PLOs.</p>
        : <div className="major-setup-actions">
          <Button variant="secondary" onClick={() => setResult(undefined)}>Create another major</Button>
          <Link className="button primary" to={`/mapper?specializationId=${encodeURIComponent(result.scope.id)}`}>Open Mapper</Link>
        </div>}
    </section> : <form onSubmit={(event) => void submit(event)} className="form-grid">
      <div className="major-setup-layout">
        <section className="panel major-setup-panel form-grid" aria-labelledby="major-details">
          <h2 id="major-details"><Building2 aria-hidden="true" /> {degreeProgram ? 'Program details' : 'Major details'}</h2>
          <fieldset className="major-setup-fields form-grid" disabled={pending}>
            <div className="major-setup-pair">
              <label>{degreeProgram ? 'Program' : 'Major'} name<input name="name" maxLength={191} required /></label>
              <label>{degreeProgram ? 'Program' : 'Major'} code<input name="code" maxLength={32} required /></label>
            </div>
            {degreeProgram && <>
              <h3>Coordinator account</h3>
              <label>Coordinator name<input name="coordinatorName" maxLength={191} required /></label>
              <label>Coordinator email<input name="email" type="email" maxLength={254} autoComplete="off" required /></label>
              <label>Initial password<input name="password" type="password" minLength={12} maxLength={1024} autoComplete="new-password" required />
                <small>Use at least 12 characters.</small></label>
            </>}
          </fieldset>
        </section>
        <section className="panel major-setup-panel form-grid" aria-labelledby="initial-plos">
          <header className="major-setup-toolbar"><h2 id="initial-plos">Initial PLOs</h2>
            <Button variant="secondary" disabled={pending} onClick={addPlo}><Plus /> Add PLO</Button></header>
          {rows.length === 0 && <p className="major-setup-muted">Optional. PLOs can be added later in Mapper.</p>}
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
        <Button type="submit" disabled={pending}>{pending ? 'Creating…' : `Create ${scopeLabel}`}</Button>
      </footer>
    </form>}
  </section>
}
