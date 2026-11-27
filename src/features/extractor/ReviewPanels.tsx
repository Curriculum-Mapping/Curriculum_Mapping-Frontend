import {
  ArrowDown, ArrowUp, Check, CloudUpload, Download, ExternalLink, FileText, ListChecks,
  Plus, RefreshCw, Save, Trash2,
} from 'lucide-react'
import { useState } from 'react'
import type { DragEvent, ReactNode } from 'react'
import { syllabusFile } from './api'
import type { CloItem, CourseOffering, ExtractionResult, Syllabus } from './api'
import PdfPreview from './PdfPreview'

export interface EditableClo extends CloItem {
  id: number
}

export function SyllabusPanel({ syllabus, page, busy, onPage, onExpired, onBrowse, onDrop }: {
  syllabus?: Syllabus | null
  page: number | null
  busy: boolean
  onPage: (page: number) => void
  onExpired: () => void
  onBrowse?: () => void
  onDrop?: (files: FileList) => void
}) {
  const [dragging, setDragging] = useState(false)
  const ready = syllabus?.preparationStatus === 'READY'
  const url = syllabus && ready ? syllabusFile(syllabus.id) : null
  const preview = url && page ? `${url}#page=${page}` : url

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (!busy && event.dataTransfer.files.length) onDrop?.(event.dataTransfer.files)
  }

  return (
    <section className="extractor-panel extractor-syllabus-panel" aria-labelledby="syllabus-heading">
      <div className="extractor-panel-header">
        <span className="extractor-panel-icon"><FileText size={18} aria-hidden="true" /></span>
        <div className="extractor-panel-heading">
          <h3 id="syllabus-heading">Syllabus preview</h3>
          {syllabus && <p title={syllabus.originalFilename}>{syllabus.originalFilename} <span>· v{syllabus.versionNumber}</span></p>}
        </div>
        {syllabus && (
          <div className="extractor-preview-actions">
            {preview && <a className="extractor-icon-button" href={preview} target="_blank" rel="noreferrer"
              aria-label="Open preview in a new tab" title="Open preview in a new tab"><ExternalLink size={16} /></a>}
            <a className="extractor-icon-button" href={syllabusFile(syllabus.id, 'original')}
              aria-label="Download original syllabus" title="Download original syllabus"><Download size={17} /></a>
          </div>
        )}
      </div>

      {url ? (
        <PdfPreview key={url} url={url} requestedPage={page} onPage={onPage} onExpired={onExpired} />
      ) : syllabus ? (
        <div className="extractor-panel-empty">
          <span className="extractor-empty-icon"><FileText size={25} aria-hidden="true" /></span>
          <strong>{syllabus.preparationStatus === 'FAILED' ? 'Preview unavailable' : 'Preparing the PDF preview'}</strong>
          <p>{syllabus.preparationStatus === 'FAILED'
            ? 'Download the original syllabus or choose Rescan to retry.'
            : 'The preview appears here when document preparation is complete.'}</p>
        </div>
      ) : onBrowse ? (
        <div className="extractor-drop-wrap">
          <div className={`extractor-drop${dragging ? ' is-dragging' : ''}`}
            onDragOver={(event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = busy ? 'none' : 'copy'
              if (!busy) setDragging(true)
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
            }}
            onDrop={drop}
          >
            <span className="extractor-empty-icon"><CloudUpload size={26} aria-hidden="true" /></span>
            <strong>Drop a syllabus here</strong>
            <p>Upload one PDF or DOCX file.</p>
            <button className="extractor-button extractor-button--primary" type="button" disabled={busy} onClick={onBrowse}>
              <CloudUpload size={16} aria-hidden="true" /> Browse files
            </button>
          </div>
        </div>
      ) : (
        <div className="extractor-panel-empty">
          <span className="extractor-empty-icon"><FileText size={25} aria-hidden="true" /></span>
          <strong>No syllabus selected</strong>
          <p>Choose a course offering to open its syllabus or upload a new one.</p>
        </div>
      )}
    </section>
  )
}

export function CourseSuggestions({ result, course, coordinator, busy, onApply }: {
  result?: ExtractionResult
  course: CourseOffering
  coordinator: boolean
  busy: boolean
  onApply: (fields: { title?: string; description?: string }) => void
}) {
  const title = result?.suggestedCourseTitle
  const description = result?.suggestedCourseDescription
  const differentTitle = !!title && title.trim() !== course.title.trim()
  const differentDescription = !!description && description.trim() !== course.description?.trim()

  if (!title && !description) return null
  return (
    <details className="extractor-metadata">
      <summary>
        <strong>Course details from syllabus</strong>
        {differentTitle || differentDescription ? <span>Differences found</span> : <span>Matches saved details</span>}
      </summary>
      <div className="extractor-metadata-body">
        <dl>
          {title && <><dt>Syllabus title</dt><dd>{title}</dd>
            {differentTitle && <><dt>Saved title</dt><dd>{course.title}</dd></>}</>}
          {description && <><dt>Syllabus description</dt><dd>{description}</dd>
            {differentDescription && <><dt>Saved description</dt><dd>{course.description || 'No saved description'}</dd></>}</>}
        </dl>
        {coordinator && (differentTitle || differentDescription) && (
          <button className="extractor-button extractor-button--small" type="button" disabled={busy}
            onClick={() => onApply({
              ...(differentTitle && { title }),
              ...(differentDescription && { description }),
            })}>Apply syllabus details</button>
        )}
      </div>
    </details>
  )
}

export function ReviewPanel({ items = [], enabled = false, busy = false, hasDraft = false, pending = false,
  savedRevision, activePage, children, onAdd, onEdit, onMove, onRemove, onPage, onDiscard, onRescan, onSave, onConfirm }: {
  items?: EditableClo[]
  enabled?: boolean
  busy?: boolean
  hasDraft?: boolean
  pending?: boolean
  savedRevision?: number
  activePage?: number | null
  children?: ReactNode
  onAdd?: () => void
  onEdit?: (id: number, statement: string) => void
  onMove?: (index: number, direction: -1 | 1) => void
  onRemove?: (index: number) => void
  onPage?: (page: number) => void
  onDiscard?: () => void
  onRescan?: () => void
  onSave?: () => void
  onConfirm?: () => void
}) {
  const disabled = !enabled || busy
  const filled = items.filter(({ statement }) => statement.trim()).length

  return (
    <section className="extractor-panel extractor-review-panel" aria-labelledby="review-heading">
      <div className="extractor-panel-header">
        <span className="extractor-panel-icon"><ListChecks size={19} aria-hidden="true" /></span>
        <div className="extractor-panel-heading">
          <h3 id="review-heading">Learning outcomes</h3>
          <p>{items.length} {items.length === 1 ? 'outcome' : 'outcomes'}{hasDraft && ` · Draft revision ${savedRevision}`}</p>
        </div>
        <button className="extractor-button extractor-button--soft extractor-button--small" type="button"
          disabled={disabled || items.length >= 200} onClick={onAdd}><Plus size={16} aria-hidden="true" /> Add outcome</button>
      </div>

      <div className="extractor-review-body" aria-busy={pending}>
        {children}
        {items.length ? (
          <ol className="extractor-clo-list">
            {items.map((item, index) => (
              <li className="extractor-clo" key={item.id}>
                <div className="extractor-clo-header">
                  <label htmlFor={`extractor-clo-${item.id}`} className="extractor-clo-label">{item.label || `Outcome ${index + 1}`}</label>
                  {item.sourcePage && (
                    onPage ? <button type="button" className="extractor-page-link" aria-pressed={activePage === item.sourcePage}
                      onClick={() => onPage(item.sourcePage!)}>Page {item.sourcePage}</button>
                      : <span className="extractor-page-link">Page {item.sourcePage}</span>
                  )}
                  <span className="extractor-clo-actions">
                    <button className="extractor-icon-button" type="button" disabled={disabled || index === 0}
                      onClick={() => onMove?.(index, -1)} aria-label={`Move outcome ${index + 1} up`} title="Move up"><ArrowUp size={15} /></button>
                    <button className="extractor-icon-button" type="button" disabled={disabled || index === items.length - 1}
                      onClick={() => onMove?.(index, 1)} aria-label={`Move outcome ${index + 1} down`} title="Move down"><ArrowDown size={15} /></button>
                    <button className="extractor-icon-button extractor-icon-button--danger" type="button" disabled={disabled}
                      onClick={() => onRemove?.(index)} aria-label={`Remove outcome ${index + 1}`} title="Remove outcome"><Trash2 size={15} /></button>
                  </span>
                </div>
                <textarea id={`extractor-clo-${item.id}`} rows={2} value={item.statement} placeholder="Enter a learning outcome…"
                  maxLength={4000} readOnly={disabled} onChange={(event) => onEdit?.(item.id, event.target.value)} />
              </li>
            ))}
          </ol>
        ) : (
          <div className="extractor-panel-empty extractor-review-empty">
            <span className="extractor-empty-icon"><ListChecks size={25} aria-hidden="true" /></span>
            <strong>{pending ? 'Waiting for the scan' : enabled ? 'No outcomes to review' : 'Nothing to review yet'}</strong>
            <p>{pending ? 'Extracted outcomes will appear here.'
              : enabled ? 'Use Add outcome to enter a statement from the syllabus.'
                : 'Upload a syllabus to extract its learning outcomes.'}</p>
          </div>
        )}
      </div>

      <div className="extractor-review-footer">
        <button type="button" className="extractor-button extractor-button--quiet" disabled={disabled} onClick={onDiscard}>Discard changes</button>
        <button type="button" className="extractor-button" disabled={disabled} onClick={onRescan}><RefreshCw size={15} aria-hidden="true" /> Rescan</button>
        <div className="extractor-save-actions">
          <button type="button" className="extractor-button" disabled={disabled} onClick={onSave}><Save size={15} aria-hidden="true" /> Save draft</button>
          <button type="button" className="extractor-button extractor-button--confirm" disabled={disabled || filled === 0}
            onClick={onConfirm}><Check size={16} aria-hidden="true" /> Confirm &amp; Save</button>
        </div>
      </div>
    </section>
  )
}
