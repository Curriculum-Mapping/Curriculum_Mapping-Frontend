import { useCallback, useState } from 'react'
import { Button } from '../../../components/ui'
import { api } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import type { CloItem } from '../../../types/domain'
import PdfPreview from '../../extractor/PdfPreview'

export function SyllabusVersionPreview({ syllabusId }: { syllabusId: string }) {
  const [open, setOpen] = useState(false)
  return <details className="workspace-preview-disclosure" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Preview syllabus</summary>
    {open && <SyllabusPreview syllabusId={syllabusId} />}
  </details>
}

function SyllabusPreview({ syllabusId }: { syllabusId: string }) {
  const [page, setPage] = useState(1)
  const load = useCallback((signal: AbortSignal) => api.syllabusFile(syllabusId, 'preview', signal), [syllabusId])
  const { data, error, retry } = useWorkspaceData(load, false)
  return <div className="extractor workspace-syllabus-preview">
    {error ? <p role="alert">{error} <Button variant="secondary" onClick={retry}>Retry preview</Button></p>
      : data ? <PdfPreview file={data.blob} requestedPage={page} onPage={setPage} /> : <p role="status">Loading syllabus preview…</p>}
  </div>
}

export function ExtractionOutcomePreview({ runId }: { runId: string }) {
  const [open, setOpen] = useState(false)
  return <details className="workspace-preview-disclosure" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Preview extracted outcomes</summary>
    {open && <HistoricalExtraction runId={runId} />}
  </details>
}

function HistoricalExtraction({ runId }: { runId: string }) {
  const load = useCallback((signal: AbortSignal) => api.extraction(runId, signal), [runId])
  const { data, error, retry } = useWorkspaceData(load, false)
  if (error) return <p role="alert">{error} <Button variant="secondary" onClick={retry}>Retry outcomes</Button></p>
  if (!data) return <p role="status">Loading extracted outcomes…</p>
  return data.result ? <OutcomeList items={data.result.clos} warnings={data.result.warnings} /> : <p>Extraction results are unavailable.</p>
}

export function OutcomeList({ items, warnings }: { items: CloItem[]; warnings?: string[] }) {
  return <>
    {warnings && warnings.length > 0 && <ul className="workspace-preview-warnings">{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>}
    {items.length ? <ol className="workspace-outcomes workspace-preview-outcomes">{items.map((item, index) => <li key={index}>
      <span>{item.label || `CLO ${index + 1}`}</span>
      <div><p>{item.statement}</p>{item.sourcePage !== null && <small>Source page {item.sourcePage}</small>}</div>
    </li>)}</ol> : <p>No learning outcomes were found.</p>}
  </>
}
