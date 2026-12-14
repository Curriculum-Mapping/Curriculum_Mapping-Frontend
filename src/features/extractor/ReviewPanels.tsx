import { ArrowDown, ArrowUp, Check, CloudUpload, Download, FileText, ListChecks, Plus, Save, Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { api } from '../../services/api'
import { useWorkspaceData } from '../../services/useWorkspaceData'
import type { CloItem, Syllabus } from '../../types/domain'
import { downloadFile } from '../../utils/downloads'
import PdfPreview from './PdfPreview'

export function SyllabusPanel({ syllabus, busy, page, onPage, onBrowse, onDrop, onManual }: {
  syllabus?: Syllabus
  busy: boolean
  page: number
  onPage: (page: number) => void
  onBrowse: () => void
  onDrop: (files: FileList) => void
  onManual?: () => void
}) {
  const [dragging, setDragging] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const id = syllabus?.id
  const ready = syllabus?.preparationStatus === 'READY'
  const loadPreview = useCallback((signal: AbortSignal) => id && ready ? api.syllabusFile(id, 'preview', signal) : Promise.resolve(null), [id, ready])
  const preview = useWorkspaceData(loadPreview, false)
  const opening = ready && preview.data === undefined && !preview.error

  async function downloadOriginal() {
    if (!syllabus) return
    setDownloading(true)
    setDownloadError('')
    try {
      const file = await api.syllabusFile(syllabus.id, 'original')
      downloadFile(file.blob, file.filename ?? syllabus.fileName)
    } catch (failure) {
      setDownloadError(failure instanceof Error ? failure.message : 'Could not download the original.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <section className="extractor-panel extractor-syllabus-panel" aria-labelledby="syllabus-heading">
      <div className="extractor-panel-header">
        <span className="extractor-panel-icon"><FileText size={18} aria-hidden="true" /></span>
        <div className="extractor-panel-heading">
          <h3 id="syllabus-heading">{syllabus ? 'Syllabus preview' : 'Add learning outcomes'}</h3>
          {syllabus && <p>Compare outcomes with the source document</p>}
        </div>
        {syllabus && <button type="button" className="extractor-icon-button" aria-label="Download original syllabus"
          disabled={downloading} title="Download original syllabus" onClick={() => void downloadOriginal()}><Download size={17} aria-hidden="true" /></button>}
      </div>
      {downloadError && <p className="extractor-download-error" role="alert">{downloadError}</p>}
      {syllabus ? (
        preview.data ? <PdfPreview key={syllabus.id} file={preview.data.blob} requestedPage={page} onPage={onPage} /> : (
          <div className="extractor-panel-empty">
            <span className="extractor-empty-icon"><FileText size={25} aria-hidden="true" /></span>
            <strong>{syllabus.preparationStatus === 'PENDING' ? 'Preparing PDF preview' : opening ? 'Opening PDF preview…' : 'Preview unavailable'}</strong>
            {!opening && <p>{preview.error ?? (syllabus.preparationStatus === 'PENDING' ? 'The preview appears after document preparation.' :
              'Try downloading the original or upload a new PDF.')}</p>}
            {preview.error && <button type="button" className="extractor-button" onClick={preview.retry}>Retry preview</button>}
          </div>
        )
      ) : (
        <div className="extractor-drop-wrap">
          <div className={`extractor-drop${dragging ? ' is-dragging' : ''}`} onDragOver={(event) => {
            event.preventDefault()
            event.dataTransfer.dropEffect = busy ? 'none' : 'copy'
            if (!busy) setDragging(true)
          }} onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
          }} onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            if (!busy) onDrop(event.dataTransfer.files)
          }}>
            <span className="extractor-empty-icon"><CloudUpload size={26} aria-hidden="true" /></span>
            <strong>Drop a syllabus here</strong>
            <p>Choose one PDF or DOCX file.</p>
            <div className="extractor-document-actions">
              <button className="extractor-button extractor-button--primary" type="button" disabled={busy} onClick={onBrowse}>
                <CloudUpload size={16} aria-hidden="true" /> Browse files
              </button>
              {onManual && <button className="extractor-button" type="button" disabled={busy} onClick={onManual}>Enter CLOs manually</button>}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

interface EditableClo extends CloItem {
  id: number
}

export function ReviewPanel({ items, busy, conflict, dirty, hasDraft, manual, extractionExhausted, canSaveDraft, onAdd, onEdit, onMove, onRemove, onPage, onDiscard, onSave, onConfirm }: {
  items: EditableClo[]
  busy: boolean
  conflict: boolean
  dirty: boolean
  hasDraft: boolean
  manual: boolean
  extractionExhausted: boolean
  canSaveDraft: boolean
  onAdd: () => void
  onEdit: (id: number, statement: string) => void
  onMove: (index: number, direction: -1 | 1) => void
  onRemove: (index: number) => void
  onPage?: (page: number) => void
  onDiscard: () => void
  onSave: () => void
  onConfirm: () => void
}) {
  return (
    <section className="extractor-panel extractor-review-panel" aria-labelledby="review-heading">
      <div className="extractor-panel-header">
        <span className="extractor-panel-icon"><ListChecks size={19} aria-hidden="true" /></span>
        <div className="extractor-panel-heading">
          <h3 id="review-heading">Learning outcomes</h3>
          <p>{items.length} {items.length === 1 ? 'outcome' : 'outcomes'}{dirty ? ' · Unsaved changes' : hasDraft ? ' · Draft saved' : ''}</p>
        </div>
        <button className="extractor-button extractor-button--soft extractor-button--small" type="button"
          disabled={busy || items.length >= 200} onClick={onAdd}><Plus size={16} aria-hidden="true" /> Add outcome</button>
      </div>
      <div className="extractor-review-body" aria-busy={busy}>
        {items.length ? <ol className="extractor-clo-list">{items.map((item, index) => (
          <li className="extractor-clo" key={item.id}>
            <div className="extractor-clo-header">
              <label htmlFor={`extractor-clo-${item.id}`} className="extractor-clo-label">{item.label || `CLO ${index + 1}`}</label>
              {item.sourcePage !== null && (onPage ? <button type="button" className="extractor-button extractor-button--quiet extractor-button--small"
                onClick={() => onPage(item.sourcePage!)}>Page {item.sourcePage}</button> : <small>Page {item.sourcePage}</small>)}
              <span className="extractor-clo-actions">
                <button className="extractor-icon-button" type="button" disabled={busy || index === 0}
                  onClick={() => onMove(index, -1)} aria-label={`Move outcome ${index + 1} up`} title="Move up"><ArrowUp size={15} /></button>
                <button className="extractor-icon-button" type="button" disabled={busy || index === items.length - 1}
                  onClick={() => onMove(index, 1)} aria-label={`Move outcome ${index + 1} down`} title="Move down"><ArrowDown size={15} /></button>
                <button className="extractor-icon-button extractor-icon-button--danger" type="button" disabled={busy}
                  onClick={() => onRemove(index)} aria-label={`Remove outcome ${index + 1}`} title="Remove outcome"><Trash2 size={15} /></button>
              </span>
            </div>
            <textarea id={`extractor-clo-${item.id}`} rows={2} value={item.statement} placeholder="Enter a learning outcome…"
              maxLength={4000} readOnly={busy} onChange={(event) => onEdit(item.id, event.target.value)} />
          </li>
        ))}</ol> : <div className="extractor-panel-empty extractor-review-empty">
          <span className="extractor-empty-icon"><ListChecks size={25}aria-hidden="true" /></span>
          <strong>No outcomes to review</strong>
          <p>{manual || extractionExhausted ? 'Add a learning outcome to start your review.' : 'Run extraction or add a statement from the syllabus.'}</p>
        </div>}
      </div>
      <div className="extractor-review-footer">
        {dirty && <button type="button" className="extractor-button extractor-button--quiet" disabled={busy} onClick={onDiscard}>Discard changes</button>}
        <div className="extractor-save-actions">
          <button type="button" className="extractor-button" disabled={busy || conflict || !canSaveDraft || (hasDraft && !dirty)} onClick={onSave}><Save size={15} aria-hidden="true" /> Save draft</button>
          <button type="button" className="extractor-button extractor-button--confirm" disabled={busy || conflict || !items.length || items.some(({ statement }) => !statement.trim())}
            onClick={onConfirm}><Check size={16} aria-hidden="true" /> Confirm outcomes</button>
        </div>
      </div>
    </section>
  )
}
