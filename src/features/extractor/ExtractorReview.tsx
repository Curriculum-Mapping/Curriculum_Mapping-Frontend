import { FileText, RefreshCw, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useApp } from '../../context/AppContext'
import { api } from '../../services/api'
import { WorkspaceError } from '../../services/workspaceService'
import type { CloItem, Course, ExtractionRun, Syllabus } from '../../types/domain'
import { ConfirmDialog, Notice, Processing } from './controls'
import { extractorPath } from './navigation'
import { ReviewPanel, SyllabusPanel } from './ReviewPanels'

interface DialogAction { title: string; text: string; label: string; proceed: () => void }

let nextOutcomeId = 0
const editable = (outcomes: CloItem[]) => outcomes.map((item) => ({ ...item, id: nextOutcomeId++ }))
const active = (run?: Pick<ExtractionRun, 'status'>) => run?.status === 'QUEUED' || run?.status === 'PROCESSING'
const message = (failure: unknown) => failure instanceof Error ? failure.message : 'Could not complete this action.'

function initialReview(course: Course) {
  const { draft, latestConfirmedSet: confirmed, latestExtraction: extraction } = course
  if (draft) return {
    items: draft.items ?? draft.outcomes.map((statement) => ({ label: null, statement, sourcePage: null })),
    sourceExtractionId: draft.sourceExtractionId ?? null,
  }
  if (extraction?.result && (!confirmed || Date.parse(extraction.createdAt) > Date.parse(confirmed.confirmedAt))) {
    return { items: extraction.result.clos, sourceExtractionId: extraction.id }
  }
  return { items: confirmed?.items ?? [], sourceExtractionId: confirmed?.sourceExtractionId ?? null }
}

export default function ExtractorReview({ course, coursePicker, onGuardChange, onReload }: {
  course: Course
  coursePicker: ReactNode
  onGuardChange: (id: string, dirty: boolean, busy: boolean) => void
  onReload: () => void
}) {
  const { profile, invalidate, expireSession } = useApp()
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const queueKey = useRef<{ syllabusId: string; key: string } | null>(null)
  const applyScan = useRef(!course.draft)
  const [syllabus, setSyllabus] = useState(course.syllabus)
  const [page, setPage] = useState(1)
  const [baseline, setBaseline] = useState(() => initialReview(course))
  const [items, setItems] = useState(() => editable(baseline.items))
  const [sourceExtractionId, setSource] = useState(baseline.sourceExtractionId)
  const [expectedRevision, setExpectedRevision] = useState(course.reviewRevision ?? 0)
  const [job, setJob] = useState<Pick<ExtractionRun, 'id' | 'status'> | undefined>(course.latestExtraction)
  const [jobId, setJobId] = useState(() => active(course.latestExtraction) ? course.latestExtraction?.id : undefined)
  const [warnings, setWarnings] = useState(course.latestExtraction?.result?.warnings ?? [])
  const [suggestion, setSuggestion] = useState(course.latestExtraction?.result)
  const [jobError, setJobError] = useState(course.latestExtraction?.failure?.message ?? '')
  const [pollError, setPollError] = useState('')
  const [pollAttempt, setPollAttempt] = useState(0)
  const [action, setAction] = useState('')
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const [comparison, setComparison] = useState<Course>()
  const [success, setSuccess] = useState('')
  const [dialog, setDialog] = useState<DialogAction | null>(null)
  const review = { items: items.map(({ statement, label, sourcePage }) => ({ statement, label, sourcePage })), sourceExtractionId }
  const dirty = sourceExtractionId !== baseline.sourceExtractionId || items.length !== baseline.items.length
    || items.some(({ statement, label, sourcePage }, index) => {
      const previous = baseline.items[index]
      return statement !== previous.statement || label !== previous.label || sourcePage !== previous.sourcePage
    })
  const busy = !!action || !!jobId

  useEffect(() => {
    onGuardChange(course.id, dirty, busy)
  }, [course.id, dirty, busy, onGuardChange])

  useEffect(() => {
    if (!dirty) return
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [dirty])

  useEffect(() => {
    if (!jobId) return
    let current = true
    let timer: number | undefined
    async function poll(id: string) {
      try {
        const next = await api.extraction(id)
        if (!current) return
        setJob(next)
        if (next.preparationStatus) {
          const status = next.preparationStatus
          setSyllabus((previous) => previous?.id === next.syllabusId ? { ...previous, preparationStatus: status } : previous)
        }
        if (active(next)) {
          timer = window.setTimeout(() => { void poll(id) }, 650)
          return
        }
        setJobId(undefined)
        setJobError(next.failure?.message ?? '')
        setWarnings(next.result?.warnings ?? [])
        setSuggestion(next.result)
        if (next.result && applyScan.current) {
          setItems(editable(next.result.clos))
          setSource(next.id)
        }
      } catch (failure) {
        if (current) {
          if (failure instanceof WorkspaceError && failure.code === 'UNAUTHENTICATED') expireSession()
          else setPollError(message(failure))
        }
      }
    }
    void poll(jobId)
    return () => { current = false; window.clearTimeout(timer) }
  }, [jobId, pollAttempt, expireSession])

  async function run(label: string, operation: () => Promise<void>) {
    setAction(label)
    setError('')
    setSuccess('')
    try {
      await operation()
    } catch (failure) {
      if (failure instanceof WorkspaceError && failure.code === 'UNAUTHENTICATED') {
        expireSession()
        return
      }
      setError(message(failure))
      if (failure instanceof WorkspaceError && ['REVIEW_CONFLICT', 'SYLLABUS_SUPERSEDED'].includes(failure.code)) setConflict(true)
    } finally {
      setAction('')
    }
  }

  async function startScan(document: Syllabus) {
    if (queueKey.current?.syllabusId !== document.id) queueKey.current = { syllabusId: document.id, key: crypto.randomUUID() }
    const queued = await api.queueExtraction(document.id, queueKey.current.key)
    queueKey.current = null
    applyScan.current = true
    setJob(queued)
    setJobError('')
    setWarnings([])
    setSuggestion(undefined)
    setJobId(queued.id)
  }

  function chooseFiles(files: FileList | null) {
    if (!files?.length || busy) return
    if (files.length !== 1 || !/\.(pdf|docx)$/i.test(files[0].name)) {
      setError('Choose one PDF or DOCX syllabus.')
      return
    }
    const file = files[0]
    const proceed = () => void run('Uploading syllabus…', async () => {
      const document = await api.upload(course.id, file)
      setSyllabus(document)
      setPage(1)
      setExpectedRevision(0)
      setConflict(false)
      setComparison(undefined)
      setJob(undefined)
      setJobError('')
      setWarnings([])
      setSuggestion(undefined)
      setBaseline({ items: [], sourceExtractionId: null })
      setSource(null)
      setItems([])
      setAction('Queueing extraction…')
      await startScan(document)
    })
    if (syllabus) {
      setDialog({ title: 'Replace the syllabus?', text: 'The new file becomes current. Earlier saved reviews and confirmed sets remain in history.', label: 'Replace syllabus', proceed })
    } else proceed()
  }

  function rescan(document: Syllabus) {
    const proceed = () => void run('Queueing extraction…', () => startScan(document))
    if (dirty) {
      setDialog({ title: 'Run extraction again?', text: 'A successful extraction will replace your unsaved edits.', label: 'Run extraction', proceed })
    } else proceed()
  }

  function addOutcome() {
    const id = nextOutcomeId++
    setItems((previous) => [...previous, { id, statement: '', label: null, sourcePage: null }])
    requestAnimationFrame(() => document.getElementById('extractor-clo-' + id)?.focus())
  }

  function moveOutcome(index: number, direction: -1 | 1) {
    setItems((previous) => {
      const next = [...previous]
      const [item] = next.splice(index, 1)
      next.splice(index + direction, 0, item)
      return next
    })
  }

  async function save(confirm: boolean) {
    if (!syllabus || conflict) return
    const saved = await api.saveReview(syllabus.id, { ...review, expectedRevision }, confirm)
    invalidate()
    if (confirm) {
      onGuardChange(course.id, false, false)
      navigate(extractorPath(course.id, 'confirmed'))
    } else {
      setExpectedRevision(saved.revision)
      setBaseline(review)
      setSuccess('Draft saved.')
    }
  }

  const currentSet = course.latestConfirmedSet?.syllabusId === syllabus?.id ? course.latestConfirmedSet : undefined
  const suggestedTitle = suggestion?.suggestedCourseTitle
  const suggestedDescription = suggestion?.suggestedCourseDescription
  const differentTitle = suggestedTitle && suggestedTitle.trim() !== course.title.trim()
  const differentDescription = suggestedDescription && suggestedDescription.trim() !== course.description?.trim()
  const comparisonStatements = comparison?.draft?.items?.map(({ statement }) => statement)
    ?? comparison?.draft?.outcomes ?? comparison?.latestConfirmedSet?.items.map(({ statement }) => statement) ?? []
  return (
    <>
      <div className="extractor-workspace-bar">
        {coursePicker}
        {syllabus && <div className="extractor-document-bar">
          <div className="extractor-document-heading">
            <span className="extractor-panel-icon"><FileText size={19} aria-hidden="true" /></span>
            <div><p>Current syllabus · Version {syllabus.version}</p><strong>{syllabus.fileName}</strong></div>
          </div>
          <div className="extractor-document-actions">
            {currentSet && <button className="extractor-button extractor-button--quiet" type="button" disabled={busy || dirty}
              onClick={() => navigate(extractorPath(course.id, 'confirmed'))}>Confirmed outcomes</button>}
            <button className="extractor-button" type="button" disabled={busy} onClick={() => input.current?.click()}>
              <Upload size={16} aria-hidden="true" /> Replace syllabus
            </button>
            <button className="extractor-button" type="button" disabled={busy} onClick={() => rescan(syllabus)}>
              <RefreshCw size={16} aria-hidden="true" /> {job?.status === 'FAILED' ? 'Retry extraction' : job ? 'Rescan syllabus' : 'Run extraction'}
            </button>
          </div>
        </div>}
      </div>
      <input ref={input} type="file" accept=".pdf,.docx" hidden onChange={(event) => {
        chooseFiles(event.currentTarget.files)
        event.currentTarget.value = ''
      }} />
      {(action || (jobId && !pollError)) && <Processing>{action || (job?.status === 'QUEUED' ? 'Extraction queued…' : 'Extracting outcomes…')}</Processing>}
      {(error || conflict) && <Notice kind="error">{error || 'A different review revision is current.'}
        {conflict && !comparison && <button className="extractor-text-button" type="button" disabled={busy}
          onClick={() => void run('Loading saved review…', async () => setComparison(await api.courseDetail(course.id)))}>
          Compare saved review
        </button>}
      </Notice>}
      {comparison && conflict && <section className="extractor-workspace-bar extractor-suggestions" aria-label="Latest saved review">
        <h3>Latest saved review</h3>
        <p>{comparison.syllabus?.id === syllabus?.id ? `Revision ${comparison.reviewRevision ?? 0}` : 'A newer syllabus is current.'}</p>
        {comparisonStatements.length
          ? <ul>{comparisonStatements.map((statement, index) => <li key={index}>{statement || 'Blank outcome'}</li>)}</ul>
          : <p>No saved outcomes for the current syllabus.</p>}
        <button className="extractor-button" type="button" onClick={() => setDialog({
          title: 'Reload the latest saved review?', text: 'Your working copy will be replaced with the current saved review.', label: 'Reload review', proceed: onReload,
        })}>Reload saved review</button>
      </section>}
      {pollError && <Notice kind="error">{pollError} <button className="extractor-text-button" type="button" onClick={() => {
        setPollError(''); setPollAttempt((value) => value + 1)
      }}>Retry status check</button></Notice>}
      {jobError && <Notice kind="error">{jobError}</Notice>}
      {warnings.length > 0 && <Notice><ul>{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></Notice>}
      {(differentTitle || differentDescription) && <details className="extractor-workspace-bar extractor-suggestions">
        <summary>Course details suggested by the syllabus</summary>
        {differentTitle && <p><strong>Title</strong> {suggestedTitle}</p>}
        {differentDescription && <p><strong>Description</strong> {suggestedDescription}</p>}
        {profile?.role === 'PROGRAM_COORDINATOR' && <button type="button" className="extractor-button" disabled={busy} onClick={() => {
          setDialog({ title: 'Apply syllabus details?', text: 'These details will update the course record.', label: 'Apply details',
            proceed: () => void run('Saving course details…', async () => {
              await api.updateCourse(course.id, {
                ...(differentTitle ? { title: suggestedTitle } : {}),
                ...(differentDescription ? { description: suggestedDescription } : {}),
              })
              invalidate()
              setSuccess('Course details updated.')
            }) })
        }}>Apply syllabus details</button>}
      </details>}
      {success && <Notice kind="success">{success}</Notice>}
      <div className={'extractor-panels extractor-panels--' + (syllabus ? 'document' : 'upload')}>
        <SyllabusPanel key={syllabus?.id ?? 'upload'} syllabus={syllabus} busy={busy} page={page} onPage={setPage}
          onBrowse={() => input.current?.click()} onDrop={chooseFiles} />
        {syllabus && <ReviewPanel items={items} busy={busy} conflict={conflict} dirty={dirty} hasDraft={(course.draft?.syllabusVersion === syllabus.version || success === 'Draft saved.')}
          onAdd={addOutcome} onEdit={(id, statement) => setItems((previous) => previous.map((item) => item.id === id ? { ...item, statement } : item))}
          onRemove={(index) => setItems((previous) => previous.filter((_, position) => position !== index))} onMove={moveOutcome}
          onPage={syllabus.preparationStatus === 'READY' ? (sourcePage) => {
            setPage(sourcePage)
            document.getElementById('syllabus-heading')?.scrollIntoView({ block: 'nearest' })
          } : undefined}
          onDiscard={() => setDialog({
            title: 'Discard your changes?', text: 'Your edits to this review will be reset.', label: 'Discard changes',
            proceed: () => { setItems(editable(baseline.items)); setSource(baseline.sourceExtractionId); setError(''); setSuccess('') },
          })}
          onSave={() => void run('Saving draft…', () => save(false))}
          onConfirm={() => setDialog({
            title: 'Confirm the reviewed outcomes?', text: 'The nonblank outcomes will be saved as a confirmed version for this syllabus.', label: 'Confirm outcomes',
            proceed: () => void run('Confirming outcomes…', () => save(true)),
          })}
        />}
      </div>
      {dialog && <ConfirmDialog action={dialog} onCancel={() => setDialog(null)} onConfirm={() => {
        setDialog(null)
        dialog.proceed()
      }} />}
    </>
  )
}
