import { ChevronDown, Download, FileText, History } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Button, EmptyState } from '../../../components/ui'
import { api } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import type { HistoryVersion } from '../../../services/workspaceService'
import type { Syllabus, TeachingLecturer } from '../../../types/domain'
import { downloadFile } from '../../../utils/downloads'
import ConfirmedExports from '../../extractor/ConfirmedExports'
import CourseStatusBadge from './CourseStatusBadge'
import { ExtractionOutcomePreview, OutcomeList, SyllabusVersionPreview } from './CourseVersionPreviews'

const historyDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Phnom_Penh',
})

const runLabels = { QUEUED: 'Queued', PROCESSING: 'In progress', SUCCEEDED: 'Completed', FAILED: 'Failed' }

function HistoryTime({ value }: { value: string }) {
  return <time dateTime={value}>{historyDate.format(new Date(value))} ICT</time>
}

function lecturerHistories(versions: HistoryVersion[], teaching: TeachingLecturer[]) {
  const histories = new Map<string, { name: string; preferredMajor?: string; versions: Map<string, HistoryVersion> }>()
  for (const { id, displayName, preferredSpecialization } of teaching) {
    histories.set(id, { name: displayName, preferredMajor: preferredSpecialization?.name, versions: new Map() })
  }

  function addVersion(id: string, name: string, version: HistoryVersion, ownsUpload: boolean) {
    const history = histories.get(id) ?? { name, versions: new Map<string, HistoryVersion>() }
    const existing = history.versions.get(version.syllabus.id)
    if (existing) return existing
    const entry: HistoryVersion = { ...version, confirmedSets: [], isCurrent: ownsUpload && version.isCurrent }
    history.versions.set(version.syllabus.id, entry)
    histories.set(id, history)
    return entry
  }

  for (const version of versions) {
    const uploader = version.syllabus.uploadedBy ?? 'Lecturer'
    const uploaderId = version.uploadedById ?? uploader
    if (version.uploadedByRole !== 'PROGRAM_COORDINATOR') addVersion(uploaderId, uploader, version, true)
    for (const set of version.confirmedSets) {
      const name = set.confirmedByName ?? 'Lecturer'
      const id = set.confirmedById ?? name
      addVersion(id, name, version, uploaderId === id).confirmedSets.push(set)
    }
  }
  return [...histories].sort(([, a], [, b]) => a.name.localeCompare(b.name))
}

export default function CourseHistory({ courseId, currentSyllabusId, coordinator, teaching = [] }: {
  courseId: string; currentSyllabusId?: string; coordinator: boolean; teaching?: TeachingLecturer[]
}) {
  const load = useCallback((signal: AbortSignal) => api.courseHistory(courseId, signal), [courseId])
  const { data, error, retry } = useWorkspaceData(load)
  if (error) return <p role="alert">{error} <Button variant="secondary" onClick={retry}>Try again</Button></p>
  if (!data) return <p role="status">Loading version history…</p>
  if (!data.length && !(coordinator && teaching.length)) return <EmptyState compact icon={<History />} title={coordinator ? 'No lecturer history yet' : 'No personal history yet'}
    description={coordinator ? 'Syllabus uploads and CLO reviews appear here for each lecturer.'
      : 'Your uploads, extractions, saved drafts, and confirmed versions for this course appear here.'} />

  const groups = coordinator ? lecturerHistories(data, teaching) : []
  return <>
    <header className="workspace-history-heading">
      <h2>{coordinator ? 'Lecturer history' : 'My version history'}</h2>
      {coordinator ? <span>{groups.length} {groups.length === 1 ? 'lecturer' : 'lecturers'}</span>
        : <span>{data.length} {data.length === 1 ? 'version' : 'versions'}</span>}
    </header>
    {coordinator ? <div className="workspace-lecturer-histories">
      {groups.map(([id, { name, preferredMajor, versions }]) => <section key={id} aria-label={name} className="workspace-lecturer-history">
        <header className="workspace-history-group-heading"><div><h3>{name}</h3>
          {preferredMajor && <p className="workspace-history-meta">Preferred major · {preferredMajor}</p>}</div>
          <span className="workspace-history-meta">{versions.size} {versions.size === 1 ? 'version' : 'versions'}</span>
        </header>
        {versions.size ? <ul className="workspace-version-history">{[...versions.values()].map((version) => <li key={version.syllabus.id}>
          <SyllabusVersionCard version={version} current={version.isCurrent === true} coordinator />
        </li>)}</ul> : <p className="workspace-history-meta">No syllabus or CLO review yet.</p>}
      </section>)}
    </div> : <ul className="workspace-version-history">
      {data.map((version) => <li key={version.syllabus.id}>
        <SyllabusVersionCard version={version} current={version.isCurrent ?? version.syllabus.id === currentSyllabusId} coordinator={false} />
      </li>)}
    </ul>}
  </>
}

function SyllabusVersionCard({ version, current, coordinator }: { version: HistoryVersion; current: boolean; coordinator: boolean }) {
  const { syllabus, draft, confirmedSets, extractionRuns } = version
  const manual = syllabus.type === 'MANUAL'
  return <details className="workspace-history-card">
    <summary className="workspace-history-card-header">
      <span className="workspace-history-file-icon"><FileText aria-hidden="true" /></span>
      <span className="workspace-history-file">
        <span className="workspace-history-version">{manual ? 'Review' : 'Syllabus'} version {syllabus.version}{current && <span className="version-chip">Current</span>}</span>
        <strong className="workspace-history-file-name">{syllabus.fileName}</strong>
        <span className="workspace-history-meta">{manual ? 'Entered' : 'Uploaded'} {syllabus.uploadedBy && <>by <strong>{syllabus.uploadedBy}</strong> · </>}
          <HistoryTime value={syllabus.uploadedAt} />
        </span>
      </span>
      <ChevronDown className="workspace-history-chevron" size={18} aria-hidden="true" />
    </summary>
    <div className="workspace-history-card-body">
      {confirmedSets.length > 0 && <section className="workspace-history-group">
        <h4>Confirmed CLOs</h4>
        {confirmedSets.map((set) => <ConfirmationRow key={set.id} set={set} />)}
      </section>}
      {draft && <section className="workspace-history-group">
        <h4>{confirmedSets[0]?.cancelledAt ? 'Reopened draft' : 'Review draft'}</h4>
        <p className="workspace-history-meta">Revision {draft.revision} · {draft.outcomes.length} outcomes · Saved{' '}
          {draft.updatedByName && <>by <strong>{draft.updatedByName}</strong> · </>}<HistoryTime value={draft.savedAt} />
        </p>
      </section>}
      {extractionRuns.length > 0 && <ExtractionHistory runs={extractionRuns} />}
      {confirmedSets.length === 0 && !draft && extractionRuns.length === 0 &&
        <p className="workspace-history-meta">{manual ? 'No confirmed CLOs yet.' : 'No review or extraction activity for this version.'}</p>}
      {!manual && <div className="workspace-history-group">
        <SyllabusDownloads syllabus={syllabus} />
        {coordinator && syllabus.preparationStatus === 'READY' && <SyllabusVersionPreview syllabusId={syllabus.id} />}
      </div>}
    </div>
  </details>
}

function ConfirmationRow({ set }: { set: HistoryVersion['confirmedSets'][number] }) {
  const [open, setOpen] = useState(false)
  return <details className="workspace-history-confirmation" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary className="workspace-history-disclosure">
      <ChevronDown className="workspace-history-chevron" size={16} aria-hidden="true" />
      <span className="workspace-history-row-label">
        <strong>Confirmed version {set.versionNumber}</strong>
        <small className="workspace-history-meta">{set.confirmedCloCount} {set.confirmedCloCount === 1 ? 'outcome' : 'outcomes'}
          {set.confirmedByName && <> · {set.confirmedByName}</>} · <HistoryTime value={set.confirmedAt} />
        </small>
      </span>
      <CourseStatusBadge status={set.cancelledAt ? 'AWAITING_REVIEW' : set.isActive ? 'CONFIRMED' : 'NO_SYLLABUS'}
        label={set.cancelledAt ? 'Cancelled' : set.isActive ? 'Current' : 'Previous'} />
    </summary>
    {open && <div className="workspace-history-result">
      {set.cancelledAt && <p className="workspace-history-meta">Cancelled{' '}
        {set.cancelledByName && <>by <strong>{set.cancelledByName}</strong> · </>}<HistoryTime value={set.cancelledAt} />
      </p>}
      <HistoricalCloSet setId={set.id} />
    </div>}
  </details>
}

function ExtractionHistory({ runs }: { runs: HistoryVersion['extractionRuns'] }) {
  const failed = runs.filter(({ status }) => status === 'FAILED').length
  return <section className="workspace-history-group workspace-history-extractions">
    <header className="workspace-history-group-heading">
      <h4>Extraction attempts</h4>
      <span className="workspace-history-meta">{runs.length} {runs.length === 1 ? 'run' : 'runs'}{failed > 0 && ` · ${failed} failed`}</span>
    </header>
    <ul className="workspace-history-run-list">
      {runs.map((run) => <li key={run.id} className="workspace-history-run">
        <div className="workspace-history-run-meta">
          <span className="workspace-history-run-status" data-status={run.status}>{runLabels[run.status]}</span>
          <span className="workspace-history-meta"><HistoryTime value={run.createdAt} />{run.requestedByName && ` · ${run.requestedByName}`}</span>
        </div>
        {run.status === 'SUCCEEDED' && <ExtractionOutcomePreview runId={run.id} />}
      </li>)}
    </ul>
  </section>
}

function HistoricalCloSet({ setId }: { setId: string }) {
  const load = useCallback((signal: AbortSignal) => api.confirmedSet(setId, signal), [setId])
  const { data, error, retry } = useWorkspaceData(load)
  if (error) return <p role="alert">{error} <Button variant="secondary" onClick={retry}>Retry outcomes</Button></p>
  if (!data) return <p role="status">Loading confirmed outcomes…</p>
  return <>
    <OutcomeList items={data.items} />
    <div className="workspace-history-downloads"><ConfirmedExports setId={setId} className="button secondary" /></div>
  </>
}

function SyllabusDownloads({ syllabus }: { syllabus: Syllabus }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function download(variant: 'original' | 'preview') {
    if (pending) return
    setPending(true)
    setError('')
    try {
      const file = await api.syllabusFile(syllabus.id, variant)
      downloadFile(file.blob, file.filename ?? (variant === 'original' ? syllabus.fileName : `syllabus-v${syllabus.version}-preview.pdf`))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not download the syllabus.')
    } finally {
      setPending(false)
    }
  }

  return <div className="workspace-history-downloads">
    <Button variant="secondary" disabled={pending} onClick={() => void download('original')}><Download aria-hidden="true" />Download original</Button>
    {syllabus.preparationStatus === 'READY'
      ? <Button variant="secondary" disabled={pending} onClick={() => void download('preview')}>Download PDF preview</Button>
      : <span className="workspace-history-meta">{syllabus.preparationStatus === 'PENDING' ? 'PDF preview is being prepared.' : 'PDF preview unavailable.'}</span>}
    {error && <p role="alert">{error}</p>}
  </div>
}
