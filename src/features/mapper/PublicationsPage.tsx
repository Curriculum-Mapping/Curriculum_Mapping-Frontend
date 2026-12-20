import { Archive, ArrowLeft, Download, Eye, Info, Plus, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button, EmptyState } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import { useWorkspaceData } from '../../services/useWorkspaceData'
import { downloadFile } from '../../utils/downloads'
import { Notice } from '../extractor/controls'
import { programApi } from '../majors/api'
import { errorMessage, publicationApi } from './api'
import type { CurriculumPublication } from './api'
import { MappingComparison } from './MappingComparison'
import '../extractor/extractor.css'
import './mapper.css'
import './publications.css'

const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Phnom_Penh' })
const versionNameLimit = 120

export default function PublicationsPage() {
  const { profile, periods, periodError, retryPeriods } = useApp()
  const [params, setParams] = useSearchParams()
  const majors = useWorkspaceData(programApi.specializations)
  const selectedMajor = majors.data?.find(({ id }) => id === params.get('specializationId'))
  const years = [...new Map(periods.map(({ academicYearId, academicYear }) => [academicYearId, academicYear])).entries()]
  const year = years.find(([id]) => id === params.get('academicYearId')) ?? years[0]
  const scopeName = selectedMajor?.name ?? profile?.program.name ?? 'Program'
  const canPublish = Boolean(majors.data && year && (selectedMajor || !majors.data.length))

  function select(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  return <section className="extractor mapper publications-page" aria-labelledby="publications-title">
    <Link className="extractor-button publications-back" to={{ pathname: '/mapper',
      search: selectedMajor ? new URLSearchParams({ specializationId: selectedMajor.id }).toString() : '' }}>
      <ArrowLeft size={16} aria-hidden="true" /> Back to Mapper
    </Link>
    <PublicationWorkspace key={`${selectedMajor?.id ?? ''}:${year?.[0] ?? ''}`}
      specializationId={selectedMajor?.id} yearId={majors.data ? year?.[0] : undefined}
      yearName={year?.[1] ?? ''} scopeName={scopeName} canPublish={canPublish}>
      <div className="publication-filters">
        <label className="mapper-scope-field"><span id="publication-scope-label">Curriculum scope</span>
          <select aria-labelledby="publication-scope-label" value={selectedMajor?.id ?? ''} disabled={!majors.data} onChange={(event) => select('specializationId', event.target.value)}>
            <option value="">{profile?.program.name ?? 'Program'}</option>
            {majors.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="mapper-scope-field"><span id="publication-year-label">Academic year</span>
          <select aria-labelledby="publication-year-label" value={year?.[0] ?? ''} disabled={!years.length} onChange={(event) => select('academicYearId', event.target.value)}>
            {!years.length && <option value="">No academic years available</option>}
            {years.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      {majors.error ? <Notice kind="error">{majors.error}{' '}
        <button type="button" className="extractor-text-button" onClick={majors.retry}>Retry scopes</button></Notice>
        : !majors.data && <p role="status">Loading curriculum scopes…</p>}
      {periodError && <Notice kind="error">{periodError}{' '}
        <button type="button" className="extractor-text-button" onClick={retryPeriods}>Retry academic years</button></Notice>}
      {majors.data && year && !canPublish &&
        <p className="mapper-muted">Select a major to publish a new version. Earlier program versions remain available here.</p>}
    </PublicationWorkspace>
  </section>
}

function PublicationWorkspace({ specializationId, yearId, yearName, scopeName, canPublish, children }: {
  specializationId?: string; yearId?: string; yearName: string; scopeName: string; canPublish: boolean; children: ReactNode
}) {
  const [selectedId, setSelectedId] = useState<string>()
  const [publishing, setPublishing] = useState(false)
  const [exportingId, setExportingId] = useState<string>()
  const [exportError, setExportError] = useState('')
  const [recent, setRecent] = useState<CurriculumPublication>()
  const list = useCallback((signal: AbortSignal) => yearId
    ? publicationApi.list(yearId, signal, specializationId) : Promise.resolve([]), [yearId, specializationId])
  const versions = useWorkspaceData(list)
  const choices = recent && !versions.data?.some(({ id }) => id === recent.id)
    ? [recent, ...(versions.data ?? [])] : versions.data ?? []
  const showPublisher = choices.some(({ publishedBy }) => publishedBy?.trim())
  const load = useCallback((signal: AbortSignal) => selectedId ? publicationApi.get(selectedId, signal) : Promise.resolve(null), [selectedId])
  const detail = useWorkspaceData(load)

  async function publish(label: string) {
    if (!yearId || !canPublish) return
    const created = await publicationApi.publish(yearId, label, specializationId)
    setRecent(created)
    setPublishing(false)
    versions.retry()
  }

  async function exportCsv(id: string) {
    setExportingId(id)
    setExportError('')
    try {
      downloadFile(await publicationApi.csv(id), `curriculum-${id}.csv`)
    } catch (error) {
      setExportError(errorMessage(error))
    } finally {
      setExportingId(undefined)
    }
  }

  return <>
    <header className="publications-header">
      <div>
        <h1 id="publications-title">Published curriculum maps</h1>
        <p>Manage and export published versions of your curriculum map.</p>
      </div>
      <Button id="publication-publish-button" disabled={!canPublish} onClick={() => setPublishing(true)}>
        <Plus size={16} aria-hidden="true" /> Publish version
      </Button>
    </header>
    {children}
    {recent && <Notice kind="success">Published “{recent.label}”.</Notice>}
    {exportError && <Notice kind="error">{exportError}</Notice>}
    {yearId && <section className="extractor-panel publication-history" aria-labelledby="publication-history-title">
      <header className="publication-history-header">
        <h2 id="publication-history-title">Published versions</h2>
        {versions.data && <span className="publication-history-count">{versions.data.length}</span>}
      </header>
      {versions.error && <div className="publication-history-state">
        <Notice kind="error">{versions.error}{' '}
          <button type="button" className="extractor-text-button" onClick={versions.retry}>Retry versions</button></Notice>
      </div>}
      {!versions.data && !versions.error && <div className="publication-history-state" role="status">Loading published versions…</div>}
      {versions.data && !choices.length && <EmptyState compact icon={<Archive aria-hidden="true" />}
        title="No published versions yet"
        description="Publish your current curriculum map to create a saved version for review and export."
        action={<Button disabled={!canPublish} onClick={() => setPublishing(true)}>Publish first version</Button>} />}
      {choices.length > 0 && <div className="publication-table publication-history-table" role="region" aria-label="Published version history" tabIndex={0}>
        <table>
          <thead><tr>
            <th scope="col">Version name</th>
            <th scope="col">Published date</th>
            {showPublisher && <th scope="col">Published by</th>}
            <th scope="col">Actions</th>
          </tr></thead>
          <tbody>{choices.map((version, index) => <tr key={version.id}>
            <th scope="row">
              <div className="publication-version-name">
                <span>{version.label}</span>
                {index === 0 && <span className="publication-latest">Latest version</span>}
              </div>
            </th>
            <td><time dateTime={version.publishedAt}>{dateTime.format(new Date(version.publishedAt))}</time></td>
            {showPublisher && <td>{version.publishedBy || '—'}</td>}
            <td><div className="publication-row-actions">
              <Button variant="secondary" aria-label={`View ${version.label}`} title="View" aria-pressed={selectedId === version.id}
                onClick={() => setSelectedId(version.id)}><Eye size={16} aria-hidden="true" /></Button>
              <Button variant="secondary" aria-label={exportingId === version.id ? `Exporting ${version.label}` : `Export ${version.label} as CSV`} title="Export CSV" disabled={Boolean(exportingId)}
                onClick={() => void exportCsv(version.id)}>
                {exportingId === version.id ? 'Exporting…' : <Download size={16} aria-hidden="true" />}
              </Button>
            </div></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>}
    {selectedId && (detail.error ? <Notice kind="error">{detail.error}{' '}
      <button type="button" className="extractor-text-button" onClick={detail.retry}>Retry version</button></Notice>
      : detail.data ? <PublishedMatrix key={detail.data.id} publication={detail.data} />
      : <p role="status">Loading curriculum map…</p>)}
    {publishing && <PublishVersionDialog scopeName={scopeName} yearName={yearName}
      onClose={() => setPublishing(false)} onPublish={publish} />}
  </>
}

function PublishVersionDialog({ scopeName, yearName, onClose, onPublish }: {
  scopeName: string; yearName: string; onClose: () => void; onPublish: (label: string) => Promise<void>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const submitting = useRef(false)
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const name = label.trim()
  const valid = name.length > 0 && name.length <= versionNameLimit

  useEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    element?.showModal()
    input.current?.focus()
    return () => {
      element?.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
      else document.getElementById('publication-publish-button')?.focus()
    }
  }, [])

  function dismiss() {
    if (!submitting.current) onClose()
  }

  async function submit() {
    if (!valid || submitting.current) return
    submitting.current = true
    setBusy(true)
    setFailure('')
    try {
      await onPublish(name)
    } catch (error) {
      setFailure(errorMessage(error))
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return <dialog ref={dialog} className="modal publication-dialog" aria-labelledby="publish-dialog-title"
    aria-describedby="publish-dialog-description" onCancel={(event) => { event.preventDefault(); dismiss() }}
    onClick={(event) => { if (event.target === event.currentTarget) dismiss() }}>
    <div>
      <header className="modal-header">
        <h2 id="publish-dialog-title">Publish curriculum map</h2>
        <button type="button" className="icon-button" disabled={busy} onClick={dismiss} aria-label="Close dialog"><X size={20} /></button>
      </header>
      <form className="form-grid publication-dialog-form" onSubmit={(event) => { event.preventDefault(); void submit() }}>
        <p id="publish-dialog-description">Save a snapshot of the current curriculum map for future review and export.</p>
        <dl className="publication-dialog-scope">
          <div><dt>Curriculum scope</dt><dd>{scopeName}</dd></div>
          <div><dt>Academic year</dt><dd>{yearName}</dd></div>
        </dl>
        <label>Version name
          <input ref={input} value={label} onChange={(event) => setLabel(event.target.value)}
            placeholder="e.g. Final curriculum review" required maxLength={versionNameLimit} readOnly={busy} />
        </label>
        <p className="publication-snapshot-note"><Info size={16} aria-hidden="true" />
          Future changes to the curriculum map will not affect this published version.</p>
        {failure && <Notice kind="error">{failure}</Notice>}
        <footer className="publication-dialog-actions">
          <Button variant="secondary" disabled={busy} onClick={dismiss}>Cancel</Button>
          <Button type="submit" disabled={busy || !valid}>{busy ? 'Publishing…' : 'Publish version'}</Button>
        </footer>
      </form>
    </div>
  </dialog>
}

function PublishedMatrix({ publication }: { publication: CurriculumPublication }) {
  const { scope, academicYear, plos, courses } = publication.snapshot
  const [courseId, setCourseId] = useState('')
  const selected = courses.find(({ id }) => id === courseId)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => { heading.current?.focus() }, [])

  return <section className="extractor-panel publication-matrix" aria-labelledby="published-matrix-title">
    <header className="mapper-toolbar">
      <div>
        <h2 id="published-matrix-title" ref={heading} tabIndex={-1}>{publication.label}</h2>
        <p className="mapper-muted">{scope.name} · {academicYear.label}
          {publication.publishedBy && <> · Published by {publication.publishedBy}</>}{' · '}
          <time dateTime={publication.publishedAt}>{dateTime.format(new Date(publication.publishedAt))}</time></p>
      </div>
    </header>
    {plos.length > 0 && <details className="publication-catalog">
      <summary>Program learning outcomes ({plos.length})</summary>
      <dl>{plos.map(({ id, code, statement }) => <div key={id}><dt>{code}</dt><dd>{statement}</dd></div>)}</dl>
    </details>}
    {courses.length === 0 ? <p className="publication-empty-message">This version contains no course offerings.</p>
      : <div className="publication-table" role="region" aria-label="Curriculum coverage matrix" tabIndex={0}>
        <table>
          <caption>Cells count supporting CLOs across current saved lecturer mappings. A dash indicates no current saved mapping.</caption>
          <thead><tr><th scope="col">Course offering</th><th scope="col">Study year</th><th scope="col">Term</th>
            <th scope="col">Mapping status</th>{plos.map(({ id, code }) => <th key={id} scope="col">{code}</th>)}</tr></thead>
          <tbody>{courses.map((course) => {
            const counts = new Map<string, number>()
            for (const { links } of course.mappings) {
              for (const { ploId } of links) counts.set(ploId, (counts.get(ploId) ?? 0) + 1)
            }
            return <tr key={course.id}>
              <th scope="row">{course.mappings.length > 0
                ? <button className="extractor-text-button" type="button" aria-expanded={course.id === courseId}
                  onClick={() => setCourseId(courseId === course.id ? '' : course.id)}>{course.code} · {course.title}</button>
                : <>{course.code} · {course.title}</>}</th>
              <td>{course.studyYear}</td><td>{course.term}</td>
              <td>{course.status === 'SAVED' ? 'Mapped' : course.status === 'NEEDS_REVIEW' ? 'Needs review' : 'Pending mapping'}</td>
              {plos.map(({ id }) => <td key={id}>{course.status === 'SAVED' ? counts.get(id) ?? 0 : '—'}</td>)}
            </tr>
          })}</tbody>
        </table>
      </div>}
    {selected && <section className="publication-evidence" aria-label="Published course evidence">
      <header className="mapper-toolbar"><h3>{selected.code} · {selected.title}</h3></header>
      {selected.mappings.map((mapping) => <section key={mapping.lecturer.id} aria-label={mapping.lecturer.displayName}>
        <header className="mapper-toolbar"><div><strong>{mapping.lecturer.displayName}</strong>
          <p className="mapper-muted">{selected.status === 'NEEDS_REVIEW' ? 'Previous mapping · ' : ''}Mapping revision {mapping.revision}
            {' · '}CLO version {mapping.confirmed.versionNumber}</p></div></header>
        <MappingComparison confirmed={mapping.confirmed} plos={mapping.plos ?? plos} links={mapping.links}
          editable={false} busy={false} />
      </section>)}
    </section>}
  </section>
}
