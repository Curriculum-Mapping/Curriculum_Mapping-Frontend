import { ChevronDown, Download, FileText, History } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Button, EmptyState } from '../../../components/ui'
import { api } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import type { HistoryVersion } from '../../../services/workspaceService'
import type { Syllabus } from '../../../types/domain'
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

export default function CourseHistory({ courseId, currentSyllabusId, coordinator }: {
  courseId: string; currentSyllabusId?: string; coordinator: boolean
}) {
  const load = useCallback((signal: AbortSignal) => api.courseHistory(courseId, signal), [courseId])
  const { data, error, retry } = useWorkspaceData(load)
  if (error) return <p role="alert">{error} <Button variant="secondary" onClick={retry}>Try again</Button></p>
  if (!data) return <p role="status">Loading version history…</p>
  if (!data.length) return <EmptyState compact icon={<History />} title={coordinator ? 'No lecturer confirmations yet' : 'No personal history yet'}
    description={coordinator ? 'Confirmed CLO versions appear here after a lecturer confirms a review for this course.'
      : 'Your uploads, extractions, saved drafts, and confirmed versions for this course appear here.'} />

  return <>
    <header className="workspace-history-heading">
      <h2>{coordinator ? 'Lecturer confirmation history' : 'My version history'}</h2>
      <span>{data.length} {data.length === 1 ? 'syllabus version' : 'syllabus versions'}</span>
    </header>
    <ul className="workspace-version-history">
      {data.map((version) => <li key={version.syllabus.id}>
        <SyllabusVersionCard version={version} current={version.syllabus.id === currentSyllabusId} coordinator={coordinator} />
      </li>)}
    </ul>
  </>
}

function SyllabusVersionCard({ version, current, coordinator }: { version: HistoryVersion; current: boolean; coordinator: boolean }) {
  const { syllabus, draft, confirmedSets, extractionRuns } = version
  return <details className="workspace-history-card">
    <summary className="workspace-history-card-header">
      <span className="workspace-history-file-icon"><FileText aria-hidden="true" /></span>
      <span className="workspace-history-file">
        <span className="workspace-history-version">Syllabus version {syllabus.version}{current && <span className="version-chip">Current</span>}</span>
        <strong className="workspace-history-file-name">{syllabus.fileName}</strong>
        <span className="workspace-history-meta">Uploaded {syllabus.uploadedBy && <>by <strong>{syllabus.uploadedBy}</strong> · </>}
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
        <p className="workspace-history-meta">No review or extraction activity for this version.</p>}
      <div className="workspace-history-group">
        <SyllabusDownloads syllabus={syllabus} />
        {coordinator && syllabus.preparationStatus === 'READY' && <SyllabusVersionPreview syllabusId={syllabus.id} />}
      </div>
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
