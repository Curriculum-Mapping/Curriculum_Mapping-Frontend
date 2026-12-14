import { FileText, RefreshCw, Upload } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useApp } from '../../context/AppContext'
import { api } from '../../services/api'
import type { AllowanceActions } from '../../services/useDailyAllowance'
import { WorkspaceError } from '../../services/workspaceService'
import type { CloItem, Course, ExtractionRun, Syllabus } from '../../types/domain'
import { featureBackState } from '../../utils/featureNavigation'
import { ConfirmDialog, Notice, Processing } from './controls'
import { extractionProgress } from './extractionStatus'
import { ExtractionQuality } from './ExtractionQuality'
import { extractorPath } from './navigation'
import { preparationFailure } from './preparation'
import { ReviewPanel, SyllabusPanel } from './ReviewPanels'

interface DialogAction { title: string; text: string; label: string; proceed: () => void }
type ReviewConflict = 'REVIEW_CONFLICT' | 'SYLLABUS_SUPERSEDED'

let nextOutcomeId = 0
const editable = (outcomes: CloItem[]) => outcomes.map((item) => ({ ...item, id: nextOutcomeId++ }))
const active = (run?: Pick<ExtractionRun, 'status'>) => run?.status === 'QUEUED' || run?.status === 'PROCESSING'
const message = (failure: unknown) => failure instanceof Error ? failure.message : 'Could not complete this action.'
const allowanceResetTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Phnom_Penh', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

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

export default function ExtractorReview({ course, coursePicker, onGuardChange, onReload, allowance }: {
  course: Course
  coursePicker: ReactNode
  onGuardChange: (id: string, dirty: boolean, busy: boolean) => void
  onReload: () => void
  allowance: AllowanceActions
}) {
  const { profile, invalidate } = useApp()
  const navigate = useNavigate()
  const allowanceNoticeId = useId()
  const input = useRef<HTMLInputElement>(null)
  const submitting = useRef(false)
  const queueKey = useRef<{ syllabusId: string; key: string } | null>(null)
  const preparationAbort = useRef<AbortController | null>(null)
  const applyScan = useRef(!course.draft)
  const [syllabus, setSyllabus] = useState(course.syllabus)
  const [manualEntry, setManualEntry] = useState(false)
  const [page, setPage] = useState(1)
  const [baseline, setBaseline] = useState(() => initialReview(course))
  const [items, setItems] = useState(() => editable(baseline.items))
  const [sourceExtractionId, setSource] = useState(baseline.sourceExtractionId)
  const [expectedRevision, setExpectedRevision] = useState(course.reviewRevision ?? 0)
  const [job, setJob] = useState<Pick<ExtractionRun, 'id' | 'status' | 'stage' | 'preparationStatus'> | undefined>(course.latestExtraction)
  const [jobId, setJobId] = useState(() => active(course.latestExtraction) ? course.latestExtraction?.id : undefined)
  const [warnings, setWarnings] = useState(course.latestExtraction?.result?.warnings ?? [])
  const [suggestion, setSuggestion] = useState(course.latestExtraction?.result)
  const [scanTitle, setScanTitle] = useState<string>()
  const [jobError, setJobError] = useState(course.latestExtraction?.failure?.message ?? '')
  const [pollError, setPollError] = useState('')
  const [pollAttempt, setPollAttempt] = useState(0)
  const [action, setAction] = useState('')
  const [retryFile, setRetryFile] = useState<File>()
  const [pendingDocument, setPendingDocument] = useState<{ document: Syllabus; failed: boolean }>()
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState<ReviewConflict>()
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
  const superseded = conflict === 'SYLLABUS_SUPERSEDED'
  const manual = syllabus ? syllabus.type === 'MANUAL' : manualEntry
  const showAllowanceNotice = Boolean(syllabus && !manual && allowance.exhausted)
  const resetTime = allowance.resetAt ? Date.parse(allowance.resetAt) : NaN

  useLayoutEffect(() => {
    onGuardChange(course.id, dirty, busy)
  }, [course.id, dirty, busy, onGuardChange])

  useEffect(() => () => preparationAbort.current?.abort(), [])

  useEffect(() => {
    if (!dirty) return
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [dirty])

  useEffect(() => {
    if (!jobId) return
    const controller = new AbortController()
    let timer: number | undefined
    async function poll(id: string) {
      try {
        const next = await api.extraction(id, controller.signal)
        if (controller.signal.aborted) return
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
        if (next.result?.suggestedCourseTitle) setScanTitle(next.result.suggestedCourseTitle)
        if (next.result && applyScan.current) {
          setItems(editable(next.result.clos))
          setSource(next.id)
        }
      } catch (failure) {
        if (!controller.signal.aborted) setPollError(message(failure))
      }
    }
    void poll(jobId)
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [jobId, pollAttempt])

  async function run(label: string, operation: () => Promise<void>) {
    if (submitting.current) return
    submitting.current = true
    setAction(label)
    setError('')
    setSuccess('')
    try {
      await operation()
    } catch (failure) {
      setError(message(failure))
      if (failure instanceof WorkspaceError && (failure.code === 'REVIEW_CONFLICT' || failure.code === 'SYLLABUS_SUPERSEDED')) {
        setConflict(failure.code)
      }
    } finally {
      submitting.current = false
      setAction('')
    }
  }

  async function startScan(document: Syllabus) {
    if (queueKey.current?.syllabusId !== document.id) queueKey.current = { syllabusId: document.id, key: crypto.randomUUID() }
    try {
      const queued = await api.queueExtraction(document.id, queueKey.current.key)
      queueKey.current = null
      applyScan.current = true
      setJob(queued)
      setJobError('')
      setWarnings([])
      setSuggestion(undefined)
      setJobId(queued.id)
    } finally {
      allowance.refresh()
    }
  }

  function chooseFiles(files: FileList | null) {
    if (!files?.length || busy || superseded) return
    if (files.length !== 1 || !/\.(pdf|docx)$/i.test(files[0].name)) {
      setError('Choose one PDF or DOCX syllabus.')
      return
    }
    const file = files[0]
    const proceed = () => uploadAndScan(file)
    if (manual && (syllabus || dirty)) {
      setDialog({ title: 'Upload a syllabus?', text: 'The file starts a new review. Any saved manual outcomes remain in history.', label: 'Upload syllabus', proceed })
    } else if (syllabus) {
      setDialog({ title: 'Replace the syllabus?', text: 'The new file becomes current. Earlier saved reviews and confirmed sets remain in history.', label: 'Replace syllabus', proceed })
    } else proceed()
  }

  function uploadAndScan(file: File) {
    void run('Uploading syllabus…', async () => {
      setRetryFile(undefined)
      let document: Syllabus
      try {
        document = await api.upload(course.id, file)
      } catch (failure) {
        if (failure instanceof WorkspaceError && (failure.status === 429 || failure.status === 503)
          && failure.code !== 'DOCUMENT_GLOBAL_STORAGE_LIMIT') setRetryFile(file)
        throw failure
      }
      if (document.preparationStatus === 'PENDING') await waitForPreparation(document)
      else await activateUpload(document)
    })
  }

  async function activateUpload(document: Syllabus) {
    setPendingDocument(undefined)
    setSyllabus(document)
    setManualEntry(false)
    setPage(1)
    setExpectedRevision(0)
    setConflict(undefined)
    setComparison(undefined)
    setJob(undefined)
    setJobError('')
    setWarnings([])
    setSuggestion(undefined)
    setScanTitle(undefined)
    setBaseline({ items: [], sourceExtractionId: null })
    setSource(null)
    setItems([])
    if (!allowance.exhausted) {
      setAction('Queueing extraction…')
      await startScan(document)
    }
  }

  async function waitForPreparation(document: Syllabus, retry = false) {
    const controller = new AbortController()
    preparationAbort.current = controller
    const deadline = AbortSignal.timeout(90_000)
    const signal = AbortSignal.any([controller.signal, deadline])
    setPendingDocument({ document, failed: retry })
    setAction('Preparing PDF preview…')
    try {
      let preparation = await (retry ? api.retrySyllabusPreparation(document.id, signal) : api.syllabusPreparation(document.id, signal))
      setPendingDocument({ document, failed: false })
      while (preparation.status === 'PENDING') {
        await new Promise((resolve) => window.setTimeout(resolve, 1000))
        signal.throwIfAborted()
        preparation = await api.syllabusPreparation(document.id, signal)
      }
      if (preparation.status !== 'READY') {
        setPendingDocument({ document, failed: true })
        throw new Error(preparationFailure(preparation.failure))
      }
      if (!preparation.isCurrent) {
        setPendingDocument(undefined)
        throw new WorkspaceError('SYLLABUS_SUPERSEDED', 'A newer syllabus is current. Open the current review.')
      }
      await activateUpload({ ...document, preparationStatus: 'READY' })
    } catch (failure) {
      if (controller.signal.aborted) return
      if (deadline.aborted) {
        throw new Error('The DOCX is still preparing. Check its status again or open it later in course history.', { cause: failure })
      }
      throw failure
    } finally {
      preparationAbort.current = null
    }
  }

  function rescan(document: Syllabus) {
    if (allowance.exhausted) return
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
    if ((!syllabus && !manual) || conflict) return
    const input = { ...review, expectedRevision }
    let revision: number
    if (syllabus) {
      revision = (await api.saveReview(syllabus.id, input, confirm)).revision
    } else {
      const saved = await api.startManualReview(course.id, input, confirm)
      setSyllabus(saved.syllabus)
      revision = saved.revision
    }
    invalidate()
    if (confirm) {
      onGuardChange(course.id, false, false)
      navigate(extractorPath(course.id, 'confirmed'), { state: featureBackState('/extractor') })
    } else {
      setExpectedRevision(revision)
      setBaseline(review)
      setSuccess('Draft saved.')
    }
  }

  function openCurrentSyllabus() {
    if (dirty) {
      setDialog({ title: 'Open current review?', text: 'Your unsaved edits to this version will be discarded.', label: 'Open current review', proceed: onReload })
    } else onReload()
  }

  const currentSet = course.latestConfirmedSet?.syllabusId === syllabus?.id ? course.latestConfirmedSet : undefined
  const savedSyllabus = syllabus?.id === course.syllabus?.id
  const detectedTitle = scanTitle ?? (savedSyllabus ? course.detectedSyllabusTitle : null)
  const savedSourceId = course.draft ? course.draft.sourceExtractionId : currentSet?.sourceExtractionId
  const sourceTitle = savedSyllabus && (!sourceExtractionId || sourceExtractionId === savedSourceId) ? course.reviewSourceSyllabusTitle : null
  const titleForConfirmation = sourceTitle ?? detectedTitle
  const suggestedDescription = suggestion?.suggestedCourseDescription
  const differentDescription = suggestedDescription && suggestedDescription.trim() !== course.description?.trim()
  const comparisonStatements = comparison?.draft?.items?.map(({ statement }) => statement)
    ?? comparison?.draft?.outcomes ?? comparison?.latestConfirmedSet?.items.map(({ statement }) => statement) ?? []
  return (
    <>
      <div className="extractor-workspace-bar">
        {coursePicker}
        {(syllabus || manual) && <div className="extractor-document-bar">
          <div className="extractor-document-heading">
            <span className="extractor-panel-icon"><FileText size={19} aria-hidden="true" /></span>
            {manual ? <div><strong>Manual CLO entry</strong>{syllabus && <p>Version {syllabus.version}</p>}</div>
              : syllabus && <div><p>Current syllabus · Version {syllabus.version}</p><strong>{syllabus.fileName}</strong></div>}
          </div>
          <div className="extractor-document-actions">
            {currentSet && <button className="extractor-button extractor-button--quiet" type="button" disabled={busy || dirty}
              onClick={() => navigate(extractorPath(course.id, 'confirmed'), { state: featureBackState('/extractor') })}>Confirmed outcomes</button>}
            <button className="extractor-button" type="button" disabled={busy || superseded} onClick={() => input.current?.click()}>
              <Upload size={16} aria-hidden="true" /> {manual ? 'Upload syllabus' : 'Replace syllabus'}
            </button>
            {syllabus && !manual && <button className="extractor-button" type="button" disabled={busy || superseded || allowance.exhausted}
              aria-describedby={showAllowanceNotice ? allowanceNoticeId : undefined} onClick={() => rescan(syllabus)}>
              <RefreshCw size={16} aria-hidden="true" /> {job?.status === 'FAILED' ? 'Retry extraction' : job ? 'Rescan syllabus' : 'Run extraction'}
            </button>}
          </div>
        </div>}
      </div>
      {showAllowanceNotice && <Notice><span id={allowanceNoticeId}>Daily extraction limit reached.
        {Number.isFinite(resetTime) && <> Extraction is available again on {allowanceResetTime.format(resetTime)} Cambodia time.</>}
        {' '}You can still preview the syllabus and add outcomes manually.</span></Notice>}
      <input ref={input} type="file" accept=".pdf,.docx" hidden onChange={(event) => {
        chooseFiles(event.currentTarget.files)
        event.currentTarget.value = ''
      }} />
      {(action || (jobId && !pollError)) && <Processing>{action || extractionProgress(job)}</Processing>}
      {(error || conflict) && <Notice kind="error">{error || (superseded ? 'A newer review is current for this course.' : 'A different review revision is current.')}
        {retryFile && !superseded && <button className="extractor-text-button" type="button" disabled={busy}
          onClick={() => uploadAndScan(retryFile)}>Retry upload of {retryFile.name}</button>}
        {superseded && <button className="extractor-text-button" type="button" disabled={busy} onClick={openCurrentSyllabus}>
          Open current review
        </button>}
        {conflict === 'REVIEW_CONFLICT' && !comparison && <button className="extractor-text-button" type="button" disabled={busy}
          onClick={() => void run('Loading saved review…', async () => setComparison(await api.courseDetail(course.id)))}>
          Compare saved review
        </button>}
      </Notice>}
      {pendingDocument && !busy && !superseded && <button className="extractor-button" type="button"
        onClick={() => void run('Checking document preparation…', () => waitForPreparation(pendingDocument.document, pendingDocument.failed))}>
        {pendingDocument.failed ? 'Retry DOCX preparation' : 'Check DOCX preparation'}
      </button>}
      {comparison && conflict === 'REVIEW_CONFLICT' && <section className="extractor-workspace-bar extractor-suggestions" aria-label="Latest saved review">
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
      {suggestion && <ExtractionQuality result={suggestion} />}
      {warnings.length > 0 && <Notice><ul>{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></Notice>}
      {!superseded && differentDescription && <details className="extractor-workspace-bar extractor-suggestions">
        <summary>Course details suggested by the syllabus</summary>
        <p><strong>Description</strong> {suggestedDescription}</p>
        {profile?.role === 'PROGRAM_COORDINATOR' && <button type="button" className="extractor-button" disabled={busy} onClick={() => {
          setDialog({ title: 'Apply syllabus details?', text: 'These details will update the course record.', label: 'Apply details',
            proceed: () => void run('Saving course details…', async () => {
              await api.updateCourse(course.id, { description: suggestedDescription })
              invalidate()
              setSuccess('Course details updated.')
            }) })
        }}>Apply syllabus details</button>}
      </details>}
      {success && <Notice kind="success">{success}</Notice>}
      <div className={'extractor-panels extractor-panels--' + (syllabus && !manual ? 'document' : 'upload')}>
        {!manual && <SyllabusPanel key={syllabus?.id ?? 'upload'} syllabus={syllabus} busy={busy} page={page} onPage={setPage}
          onBrowse={() => input.current?.click()} onDrop={chooseFiles}
          onManual={profile?.role === 'LECTURER' ? () => { setManualEntry(true); addOutcome() } : undefined} />}
        {(syllabus || manual) && <ReviewPanel items={items} busy={busy} conflict={Boolean(conflict)} dirty={dirty}
          hasDraft={Boolean((syllabus && course.draft?.syllabusVersion === syllabus.version) || success === 'Draft saved.')}
          manual={manual} extractionExhausted={allowance.exhausted} canSaveDraft={Boolean(syllabus || items.length)}
          onAdd={addOutcome} onEdit={(id, statement) => setItems((previous) => previous.map((item) => item.id === id ? { ...item, statement } : item))}
          onRemove={(index) => setItems((previous) => previous.filter((_, position) => position !== index))} onMove={moveOutcome}
          onPage={syllabus?.preparationStatus === 'READY' ? (sourcePage) => {
            setPage(sourcePage)
            document.getElementById('syllabus-heading')?.scrollIntoView({ block: 'nearest' })
          } : undefined}
          onDiscard={() => setDialog({
            title: 'Discard your changes?', text: 'Your edits to this review will be reset.', label: 'Discard changes',
            proceed: () => { setItems(editable(baseline.items)); setSource(baseline.sourceExtractionId); setError(''); setSuccess('') },
          })}
          onSave={() => void run('Saving draft…', () => save(false))}
          onConfirm={() => setDialog({
            title: 'Confirm the reviewed outcomes?',
            text: manual ? `Confirm these manually entered outcomes for ${course.code} · ${course.title}.`
              : titleForConfirmation
              ? `Verify that “${titleForConfirmation}” belongs to ${course.code} · ${course.title} before confirming.`
              : `Verify that the syllabus belongs to ${course.code} · ${course.title} before confirming. A syllabus title was not detected.`,
            label: 'Confirm outcomes',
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
