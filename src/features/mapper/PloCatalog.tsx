import { BookOpen, Pencil, Plus, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Notice } from '../extractor/controls'
import { mapperApi, errorMessage } from './api'
import type { Plo } from './api'

export function PloCatalog({ plos, majorName, onSaved }: {
  plos: Plo[]
  majorName: string
  onSaved: (plo: Plo) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const codeInput = useRef<HTMLInputElement>(null)
  const editor = useRef<HTMLFormElement>(null)
  const titleId = useId()
  const [editing, setEditing] = useState<Plo | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (editing) codeInput.current?.focus()
  }, [editing])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const plo = await mapperApi.savePlo({ code: String(fields.get('code')), statement: String(fields.get('statement')) }, editing?.id)
      form.reset()
      setEditing(null)
      setSuccess('Program learning outcome saved.')
      onSaved(plo)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <button ref={trigger} type="button" className="extractor-button" aria-haspopup="dialog" onClick={() => {
      dialog.current?.showModal()
      if (!plos.length) codeInput.current?.focus()
    }}>
      <BookOpen size={17} aria-hidden="true" /> {plos.length ? 'Manage major PLOs' : 'Add a major PLO'}
    </button>
    <dialog ref={dialog} className="mapper-catalog" aria-labelledby={titleId}
      onCancel={(event) => { if (busy) event.preventDefault() }} onClose={() => {
        editor.current?.reset()
        setEditing(null)
        setError('')
        setSuccess('')
        trigger.current?.focus()
      }}>
      <header className="mapper-toolbar">
        <div><h2 id={titleId}>{majorName} PLO catalog</h2>
          <p className="mapper-muted">{plos.length} {plos.length === 1 ? 'outcome' : 'outcomes'}</p></div>
        <button type="button" className="extractor-button mapper-icon-button" aria-label="Close PLO catalog" disabled={busy}
          onClick={() => dialog.current?.close()}><X size={18} aria-hidden="true" /></button>
      </header>
      <div className="mapper-catalog-body">
        <div>
          {plos.length ? <ul className="mapper-list">{plos.map((plo) => <li key={plo.id}>
            <div><strong>{plo.code}</strong><p>{plo.statement}</p></div>
            <button type="button" className="extractor-button mapper-icon-button" disabled={busy} aria-label={`Edit ${plo.code}`}
              onClick={() => { setEditing(plo); setError(''); setSuccess('') }}><Pencil size={15} aria-hidden="true" /></button>
          </li>)}</ul> : <p className="mapper-muted">Add the first PLO for {majorName}. It will be available to courses in this major.</p>}
        </div>
        <form ref={editor} className="mapper-stack" key={editing?.id ?? 'new'} onSubmit={(event) => void save(event)}>
          <h3>{editing ? `Edit ${editing.code}` : 'Add a major PLO'}</h3>
          <label>PLO code<input ref={codeInput} name="code" placeholder="PLO 1" maxLength={32} defaultValue={editing?.code} disabled={busy} required /></label>
          <label>PLO statement<textarea name="statement" rows={4} maxLength={4000} defaultValue={editing?.statement} disabled={busy} required /></label>
          <div className="mapper-actions">
            <button className="extractor-button extractor-button--primary" disabled={busy}>
              {!editing && <Plus size={16} aria-hidden="true" />}{busy ? 'Saving…' : 'Save PLO'}
            </button>
            {editing && <button type="button" className="extractor-button" disabled={busy} onClick={() => setEditing(null)}>Cancel edit</button>}
          </div>
          {error && <Notice kind="error">{error}</Notice>}
          {success && <Notice kind="success">{success}</Notice>}
        </form>
      </div>
    </dialog>
  </>
}
