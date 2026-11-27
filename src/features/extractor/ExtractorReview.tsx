import { Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../auth/api'
import {
  extractorPath, failureMessage, getExtraction, getWorkspace, queueExtraction,
  saveReview, updateCourseDetails, uploadSyllabus, workspacePath,
} from './api'
import type { CourseOffering, CourseWorkspace, ExtractionRun, SavedReview, Syllabus } from './api'
import { ConfirmDialog, Notice, Processing } from './controls'
import { CourseSuggestions, ReviewPanel, SyllabusPanel } from './ReviewPanels'
import type { EditableClo } from './ReviewPanels'

interface DialogAction {
  title: string
  text: string
  label: string
  proceed: () => void
}

let nextOutcomeId = 0

function editable(review: SavedReview) {
  return review.items.map((item): EditableClo => ({ ...item, id: nextOutcomeId++ }))
}

function initialReview({ draft, latestExtraction, latestConfirmedCloSet }: CourseWorkspace): SavedReview {
  if (draft) return draft
  if (latestExtraction?.result && (!latestConfirmedCloSet
      || (latestExtraction.createdAt && Date.parse(latestExtraction.createdAt) > Date.parse(latestConfirmedCloSet.confirmedAt)))) {
    return { items: latestExtraction.result.clos, sourceExtractionId: latestExtraction.id }
  }
  return latestConfirmedCloSet ?? { items: [], sourceExtractionId: null }
}

function inProgress(run?: ExtractionRun | null) {
  return run?.status === 'QUEUED' || run?.status === 'PROCESSING'
}

export default function ExtractorReview({ workspace, coordinator, onExpired, onGuardChange, onCourseUpdated }: {
  workspace: CourseWorkspace
  coordinator: boolean
  onExpired: () => void
  onGuardChange: (id: string, dirty: boolean, busy: boolean) => void
  onCourseUpdated: (course: CourseOffering) => void
}) {
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const queueKey = useRef<{ syllabusId: string; key: string } | null>(null)
  const applyScan = useRef(!workspace.draft)
  const [course, setCourse] = useState(workspace)
  const [syllabus, setSyllabus] = useState(workspace.currentSyllabus)
  const [run, setRun] = useState(workspace.latestExtraction)
  const [baseline, setBaseline] = useState(() => initialReview(workspace))
  const [items, setItems] = useState(() => editable(baseline))
  const [sourceExtractionId, setSource] = useState(baseline.sourceExtractionId)
  const [saved, setSaved] = useState<SavedReview | null>(workspace.draft)
  const [revision, setRevision] = useState(workspace.reviewRevision)
  const [page, setPage] = useState<number | null>(null)
  const [action, setAction] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [pollError, setPollError] = useState('')
  const [pollAttempt, setPollAttempt] = useState(0)
  const [comparison, setComparison] = useState<CourseWorkspace | null>(null)
  const [conflict, setConflict] = useState(false)
  const [dialog, setDialog] = useState<DialogAction | null>(null)
  const review: SavedReview = { items: items.map(({ label, statement, sourcePage }) => ({ label, statement, sourcePage })), sourceExtractionId }
  const dirty = JSON.stringify(review.items) !== JSON.stringify(baseline.items) || review.sourceExtractionId !== baseline.sourceExtractionId
  const activeId = inProgress(run) ? run!.id : undefined
  const busy = !!action || !!activeId

  useEffect(() => {
    onGuardChange(workspace.id, dirty, busy)
  }, [workspace.id, dirty, busy, onGuardChange])

  useEffect(() => {
    if (!dirty) return
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [dirty])

  useEffect(() => {
    if (!activeId) return
    const controller = new AbortController()
    let timer: number | undefined

    async function poll(id: string) {
      try {
        const next = await getExtraction(id, controller.signal)
        if (controller.signal.aborted) return
        setRun(next)
        if (next.preparationStatus) {
          setSyllabus((prev) => prev && { ...prev, preparationStatus: next.preparationStatus! })
        }
        if (inProgress(next)) {
          timer = window.setTimeout(() => { void poll(id) }, 1250)
          return
        }
        if (next.result && applyScan.current) {
          const fresh = { items: next.result.clos, sourceExtractionId: next.id }
          setItems(editable(fresh))
          setBaseline(fresh)
          setSource(next.id)
          setPage(null)
        }
      } catch (failure) {
        if (!controller.signal.aborted) setPollError(failureMessage(failure, onExpired))
      }
    }

    void poll(activeId)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [activeId, onExpired, pollAttempt])

  function resetFeedback() {
    setError('')
    setSuccess('')
    setPollError('')
  }

  async function startScan(document: Syllabus) {
    if (queueKey.current?.syllabusId !== document.id) {
      queueKey.current = { syllabusId: document.id, key: crypto.randomUUID() }
    }
    const queued = await queueExtraction(document.id, queueKey.current.key)
    queueKey.current = null
    applyScan.current = true
    if (!inProgress(queued)) {
      // An idempotent retry can refer to a job that completed before its first response reached the browser.
      setRun({ ...queued, status: 'QUEUED' })
      return
    }
    setRun(queued)
  }

  async function upload(file: File) {
    setAction('Uploading syllabus…')
    resetFeedback()
    try {
      const document = await uploadSyllabus(workspace.id, file)
      setSyllabus(document)
      setPage(null)
      setRun(null)
      setRevision(0)
      setSaved(null)
      setComparison(null)
      setConflict(false)
      const empty = { items: [], sourceExtractionId: null }
      setBaseline(empty)
      setItems([])
      setSource(null)
      setAction('Queueing extraction…')
      await startScan(document)
    } catch (failure) {
      setError(failureMessage(failure, onExpired))
    } finally {
      setAction('')
    }
  }

  function chooseFiles(files: FileList | null) {
    if (!files?.length || busy) return
    if (files.length !== 1 || !/\.(pdf|docx)$/i.test(files[0].name)) {
      setError('Choose one PDF or DOCX syllabus.')
      return
    }
    const file = files[0]
    if (syllabus) {
      setDialog({
        title: 'Upload a new syllabus version?',
        text: dirty ? 'Your unsaved edits will be discarded. Earlier saved versions remain in course history.'
          : 'This syllabus becomes the current version. Earlier saved versions remain in course history.',
        label: 'Upload and scan',
        proceed: () => { void upload(file) },
      })
    } else void upload(file)
  }

  async function rescan() {
    if (!syllabus || busy) return
    setAction('Queueing extraction…')
    resetFeedback()
    try {
      await startScan(syllabus)
    } catch (failure) {
      setError(failureMessage(failure, onExpired))
    } finally {
      setAction('')
    }
  }

  function discard() {
    if (!saved) {
      navigate(workspacePath(workspace.id))
      return
    }
    setItems(editable(saved))
    setSource(saved.sourceExtractionId)
    setBaseline(saved)
    resetFeedback()
    setComparison(null)
  }

  async function persist(confirm: boolean) {
    if (!syllabus || busy || conflict) return
    resetFeedback()
    setAction(confirm ? 'Confirming outcomes…' : 'Saving draft…')
    try {
      const response = await saveReview(syllabus.id, review, revision, confirm)
      if (confirm) {
        navigate(`${workspacePath(workspace.id)}?tab=confirmed-clos`)
        return
      }
      setSaved(response.draft)
      setRevision(response.revision)
      setBaseline(review)
      setSuccess('Draft saved.')
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) setConflict(true)
      setError(failureMessage(failure, onExpired))
    } finally {
      setAction('')
    }
  }

  async function compare() {
    setAction('Opening latest saved review…')
    try {
      setComparison(await getWorkspace(workspace.id))
    } catch (failure) {
      setError(failureMessage(failure, onExpired))
    } finally {
      setAction('')
    }
  }

  function loadLatestDraft() {
    if (!comparison || comparison.currentSyllabus?.id !== syllabus?.id) return
    const latest = initialReview(comparison)
    setItems(editable(latest))
    setBaseline(latest)
    setSource(latest.sourceExtractionId)
    setSaved(comparison.draft)
    setRevision(comparison.reviewRevision)
    setRun(comparison.latestExtraction)
    applyScan.current = !comparison.draft
    setConflict(false)
    setComparison(null)
    setError('')
  }

  async function applyCourseDetails(fields: { title?: string; description?: string }) {
    setAction('Saving course details…')
    resetFeedback()
    try {
      const updated = await updateCourseDetails(workspace.id, fields)
      setCourse((prev) => ({ ...prev, ...updated }))
      onCourseUpdated(updated)
      setSuccess('Course details updated.')
    } catch (failure) {
      setError(failureMessage(failure, onExpired))
    } finally {
      setAction('')
    }
  }

  function addOutcome() {
    const id = nextOutcomeId++
    setItems((prev) => [...prev, { id, label: null, statement: '', sourcePage: null }])
    requestAnimationFrame(() => document.getElementById(`extractor-clo-${id}`)?.focus())
  }

  function moveOutcome(index: number, direction: -1 | 1) {
    setItems((prev) => {
      const next = [...prev]
      const destination = index + direction
      if (destination < 0 || destination >= next.length) return prev
      const [moved] = next.splice(index, 1)
      next.splice(destination, 0, moved)
      return next
    })
  }

  const comparisonItems = comparison?.draft?.items ?? comparison?.latestConfirmedCloSet?.items ?? []
  const progress = action || (!activeId || pollError ? '' : syllabus?.preparationStatus === 'PENDING'
    ? 'Preparing the PDF preview…'
    : run?.status === 'QUEUED' ? 'Extraction queued…' : 'Reading the syllabus and extracting outcomes…')

  return (
    <>
      {syllabus && (
        <div className="extractor-document-bar">
          <span>Reviewing syllabus <strong>version {syllabus.versionNumber}</strong>
            {dirty && <span className="extractor-unsaved">Unsaved changes</span>}
          </span>
          <button className="extractor-button extractor-button--primary" type="button" disabled={busy}
            onClick={() => input.current?.click()}>
            <Upload size={16} aria-hidden="true" /> Upload new syllabus
          </button>
        </div>
      )}
      <input ref={input} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        hidden onChange={(event) => {
          chooseFiles(event.currentTarget.files)
          event.currentTarget.value = ''
        }} />
      {progress && <Processing>{progress}</Processing>}
      {(error || conflict) && (
        <Notice kind="error">
          {error || 'Review changed. Compare the latest saved revision before saving.'}
          {conflict && !comparison && <button className="extractor-text-button" type="button" disabled={!!action} onClick={() => { void compare() }}>
            Compare latest saved review
          </button>}
        </Notice>
      )}
      {success && <Notice kind="success">{success}</Notice>}
      {pollError && <Notice kind="error">
        {pollError}
        <button className="extractor-text-button" type="button" onClick={() => {
          setPollError('')
          setPollAttempt((attempt) => attempt + 1)
        }}>Retry status check</button>
      </Notice>}
      {run?.failure && !progress && <Notice kind="error">{run.failure.message}</Notice>}
      {comparison && (
        <section className="extractor-comparison" aria-label="Latest saved review">
          <h3>Latest saved review</h3>
          {comparison.currentSyllabus?.id === syllabus?.id ? (
            <>
              <p>Revision {comparison.reviewRevision}. Your working copy is still in the editor.</p>
              {comparisonItems.length ? (
                <ol>{comparisonItems.map((item, index) => <li key={index}>{item.statement || 'Blank outcome'}</li>)}</ol>
              ) : <p>There are no saved outcomes for this syllabus version.</p>}
              <button className="extractor-button" type="button" onClick={() => setDialog({
                title: 'Open the latest saved review?',
                text: 'This will replace your current working copy.',
                label: 'Open latest review',
                proceed: loadLatestDraft,
              })}>Open latest review</button>
            </>
          ) : (
            <>
              <p>A newer syllabus is current. Open it separately to keep this working copy visible.</p>
              <Link className="extractor-button" to={extractorPath(workspace.id)} target="_blank" rel="noreferrer">Open current syllabus</Link>
            </>
          )}
        </section>
      )}
      <div className={`extractor-panels${syllabus?.preparationStatus === 'READY' ? ' extractor-panels--document' : ''}`}>
        <SyllabusPanel syllabus={syllabus} page={page} busy={busy} onPage={setPage} onExpired={onExpired}
          onBrowse={() => input.current?.click()} onDrop={chooseFiles} />
        <ReviewPanel items={items} enabled={!!syllabus} busy={busy} hasDraft={!!saved} savedRevision={revision} pending={!!activeId} activePage={page}
          onAdd={addOutcome}
          onEdit={(id, statement) => setItems((prev) => prev.map((item) => item.id === id ? { ...item, statement } : item))}
          onRemove={(index) => setItems((prev) => prev.filter((_, position) => position !== index))}
          onMove={moveOutcome}
          onPage={syllabus?.preparationStatus === 'READY' ? (sourcePage) => {
            setPage(sourcePage)
            document.getElementById('syllabus-heading')?.closest('section')?.scrollIntoView({ block: 'nearest' })
          } : undefined}
          onDiscard={() => {
            if (!dirty) discard()
            else setDialog({ title: 'Discard your changes?', text: saved ? 'The last saved draft will be restored.' : 'You’ll return to Course Workspace.',
              label: 'Discard changes', proceed: discard })
          }}
          onRescan={() => {
            if (!dirty) void rescan()
            else setDialog({ title: 'Rescan this syllabus?', text: 'A successful scan will replace your unsaved edits. Your saved draft stays available.',
              label: 'Rescan syllabus', proceed: () => { void rescan() } })
          }}
          onSave={() => { if (!conflict) void persist(false); else void compare() }}
          onConfirm={() => {
            if (conflict) { void compare(); return }
            setDialog({ title: 'Confirm the reviewed outcomes?', text: 'The outcomes will be saved as a confirmed version for this syllabus.',
              label: 'Confirm & Save', proceed: () => { void persist(true) } })
          }}
        >
          {run?.result?.warnings.length ? <Notice><ul>{run.result.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></Notice> : null}
          <CourseSuggestions result={run?.result} course={course} coordinator={coordinator} busy={busy}
            onApply={(fields) => setDialog({
              title: 'Apply syllabus details?',
              text: 'The selected title or description from the syllabus will become the saved course metadata.',
              label: 'Apply details',
              proceed: () => { void applyCourseDetails(fields) },
            })} />
        </ReviewPanel>
      </div>
      {dialog && <ConfirmDialog action={dialog} onCancel={() => setDialog(null)} onConfirm={() => {
        setDialog(null)
        dialog.proceed()
      }} />}
    </>
  )
}
