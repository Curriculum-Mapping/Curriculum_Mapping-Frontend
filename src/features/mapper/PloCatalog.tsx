import { BookOpen, Pencil, Plus, X } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { useWorkspaceData } from '../../services/useWorkspaceData'
import { ConfirmDialog, Notice } from '../extractor/controls'
import type { Specialization } from '../majors/api'
import { mapperApi, errorMessage } from './api'
import type { Plo } from './api'
import { MajorPicker } from './MajorPicker'

type CatalogScope = { scopeName: string; specializationId?: string }

export function PloCatalog({ programName, majors, selectedMajor, initiallyOpen, onSelectMajor, onSaved }: {
  programName: string; majors: Specialization[]; selectedMajor?: Specialization; initiallyOpen: boolean
  onSelectMajor: (id: string) => void; onSaved: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const [open, setOpen] = useState(initiallyOpen)
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [pendingMajorId, setPendingMajorId] = useState<string>()
  const hasMajors = majors.length > 0
  const scopeName = selectedMajor?.name ?? programName

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal()
  }, [open])

  function chooseMajor(id: string) {
    if (busy || id === selectedMajor?.id) return
    if (dirty) setPendingMajorId(id)
    else onSelectMajor(id)
  }

  return <>
    <button ref={trigger} type="button" className="extractor-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <BookOpen size={17} aria-hidden="true" /> Manage PLOs
    </button>
    <dialog ref={dialog} className="mapper-catalog" aria-labelledby={titleId}
      onCancel={(event) => { if (busy) event.preventDefault() }} onClose={() => {
        setOpen(false)
        setDirty(false)
        trigger.current?.focus()
      }}>
      <header className="mapper-toolbar">
        <h2 id={titleId}>{hasMajors && !selectedMajor ? 'PLO catalogs' : `${scopeName} PLO catalog`}</h2>
        <button type="button" className="extractor-button mapper-icon-button" aria-label="Close PLO catalog" disabled={busy}
          onClick={() => dialog.current?.close()}><X size={18} aria-hidden="true" /></button>
      </header>
      <div className="mapper-catalog-scope">
        {hasMajors ? <MajorPicker majors={majors} selectedId={selectedMajor?.id} disabled={busy} onChange={chooseMajor} />
          : <>
            <p className="mapper-muted">Program-level catalog. Add a major to give it a separate PLO catalog.</p>
            <Link className="extractor-button" to="/course-overview/new-major">New major</Link>
          </>}
      </div>
      {open && (hasMajors && !selectedMajor
        ? <p className="mapper-catalog-message">Choose a major to view or add its PLOs.</p>
        : <CatalogEditor key={selectedMajor?.id ?? programName} scopeName={scopeName} specializationId={selectedMajor?.id}
          busy={busy} onBusyChange={setBusy} onDirtyChange={setDirty} onSaved={onSaved} />)}
    </dialog>
    {pendingMajorId && <ConfirmDialog action={{ title: 'Switch major?', text: 'Your unsaved PLO changes will be discarded.', label: 'Switch major' }}
      onCancel={() => setPendingMajorId(undefined)} onConfirm={() => {
        onSelectMajor(pendingMajorId)
        setPendingMajorId(undefined)
        setDirty(false)
      }} />}
  </>
}

function CatalogEditor({ scopeName, specializationId, busy, onBusyChange, onDirtyChange, onSaved }: CatalogScope & {
  busy: boolean; onBusyChange: (busy: boolean) => void; onDirtyChange: (dirty: boolean) => void; onSaved: () => void
}) {
  const load = useCallback((signal: AbortSignal) => mapperApi.catalog(signal, specializationId), [specializationId])
  const catalog = useWorkspaceData(load, false)
  const [changes, setChanges] = useState<Plo[]>([])
  const codeInput = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState<Plo | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    if (editing) codeInput.current?.focus()
  }, [editing])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const fields = new FormData(form)
    onBusyChange(true)
    setError('')
    setSuccess('')
    try {
      const plo = await mapperApi.savePlo({ code: String(fields.get('code')), statement: String(fields.get('statement')) }, editing?.id, specializationId)
      form.reset()
      setEditing(null)
      setChanges((previous) => [...previous.filter(({ id }) => id !== plo.id), plo])
      setSuccess(`PLO saved to ${scopeName}.`)
      onDirtyChange(false)
      onSaved()
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      onBusyChange(false)
    }
  }

  if (catalog.error) return <div className="mapper-catalog-message"><Notice kind="error">{catalog.error}{' '}
    <button type="button" className="extractor-text-button" onClick={catalog.retry}>Retry PLO catalog</button>
  </Notice></div>
  if (!catalog.data) return <p className="mapper-catalog-message mapper-muted" role="status">Loading PLO catalog…</p>

  const plos = [...new Map([...catalog.data, ...changes].map((plo) => [plo.id, plo])).values()]
  return (
      <div className="mapper-catalog-body">
        <div>
          {plos.length ? <ul className="mapper-list">{plos.map((plo) => <li key={plo.id}>
            <div><strong>{plo.code}</strong><p>{plo.statement}</p></div>
            <button type="button" className="extractor-button mapper-icon-button" disabled={busy} aria-label={`Edit ${plo.code}`}
              onClick={() => { setEditing(plo); onDirtyChange(false); setError(''); setSuccess('') }}><Pencil size={15} aria-hidden="true" /></button>
          </li>)}</ul> : <p className="mapper-muted">Add the first PLO for {scopeName}.</p>}
        </div>
        <form className="mapper-stack" key={editing?.id ?? 'new'} onChange={() => onDirtyChange(true)} onSubmit={(event) => void save(event)}>
          <h3>{editing ? `Edit ${editing.code}` : 'Add a PLO'}</h3>
          <label>PLO code<input ref={codeInput} name="code" placeholder="PLO 1" maxLength={32} defaultValue={editing?.code} disabled={busy} required /></label>
          <label>PLO statement<textarea name="statement" rows={4} maxLength={4000} defaultValue={editing?.statement} disabled={busy} required /></label>
          <div className="mapper-actions">
            <button className="extractor-button extractor-button--primary" disabled={busy}>
              {!editing && <Plus size={16} aria-hidden="true" />}{busy ? 'Saving…' : 'Save PLO'}
            </button>
            {editing && <button type="button" className="extractor-button" disabled={busy}
              onClick={() => { setEditing(null); onDirtyChange(false); setError('') }}>Cancel edit</button>}
          </div>
          {error && <Notice kind="error">{error}</Notice>}
          {success && <Notice kind="success">{success}</Notice>}
        </form>
      </div>
  )
}
