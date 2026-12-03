import { Archive, ArrowLeft, Download } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useApp } from '../../context/AppContext'
import { useWorkspaceData } from '../../services/useWorkspaceData'
import { downloadFile } from '../../utils/downloads'
import { ConfirmDialog, Notice } from '../extractor/controls'
import { programApi } from '../majors/api'
import { errorMessage, publicationApi } from './api'
import type { CurriculumPublication } from './api'
import { MappingComparison } from './MappingComparison'
import '../extractor/extractor.css'
import './mapper.css'

const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Phnom_Penh' })

export default function PublicationsPage() {
  const { profile, periods } = useApp()
  const [params, setParams] = useSearchParams()
  const majors = useWorkspaceData(programApi.specializations)
  const selectedMajor = majors.data?.find(({ id }) => id === params.get('specializationId'))
  const years = [...new Map(periods.map(({ academicYearId, academicYear }) => [academicYearId, academicYear])).entries()]
  const yearId = years.find(([id]) => id === params.get('academicYearId'))?.[0] ?? years[0]?.[0]
  const scopeName = selectedMajor?.name ?? profile?.program.name ?? 'Program'

  function select(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  return <section className="extractor mapper" aria-labelledby="publications-title">
    <header className="mapper-coordinator-header">
      <div className="extractor-header-copy">
        <div className="extractor-header-icon"><Archive size={24} aria-hidden="true" /></div>
        <div><h1 id="publications-title">Published curriculum maps</h1>
          <p>Review and export saved versions of your curriculum map.</p></div>
      </div>
      <Link className="extractor-button" to={{ pathname: '/mapper',
        search: selectedMajor ? new URLSearchParams({ specializationId: selectedMajor.id }).toString() : '' }}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to Mapper
      </Link>
    </header>
    {majors.error ? <Notice kind="error">{majors.error}{' '}
      <button type="button" className="extractor-text-button" onClick={majors.retry}>Retry majors</button></Notice>
      : !majors.data && <p role="status">Loading curriculum scopes…</p>}
    <div className="extractor-panel mapper-toolbar publication-filters">
      <label className="mapper-scope-field">Curriculum scope
        <select value={selectedMajor?.id ?? ''} disabled={!majors.data} onChange={(event) => select('specializationId', event.target.value)}>
          <option value="">{profile?.program.name ?? 'Program'}</option>
          {majors.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="mapper-scope-field">Academic year
        <select value={yearId ?? ''} disabled={!years.length} onChange={(event) => select('academicYearId', event.target.value)}>
          {!years.length && <option value="">No academic years available</option>}
          {years.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
    </div>
    {majors.data && yearId && <PublicationWorkspace key={`${selectedMajor?.id ?? ''}:${yearId}`}
      specializationId={selectedMajor?.id} yearId={yearId} scopeName={scopeName}
      canPublish={Boolean(selectedMajor || !majors.data.length)} />}
  </section>
}

function PublicationWorkspace({ specializationId, yearId, scopeName, canPublish }: {
  specializationId?: string; yearId: string; scopeName: string; canPublish: boolean
}) {
  const [label, setLabel] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState<'publish' | 'export'>()
  const [failure, setFailure] = useState('')
  const [recent, setRecent] = useState<CurriculumPublication>()
  const list = useCallback((signal: AbortSignal) => publicationApi.list(yearId, signal, specializationId), [yearId, specializationId])
  const versions = useWorkspaceData(list)
  const choices = recent && !versions.data?.some(({ id }) => id === recent.id)
    ? [recent, ...(versions.data ?? [])] : versions.data ?? []
  const activeId = selectedId || choices[0]?.id
  const load = useCallback((signal: AbortSignal) => activeId ? publicationApi.get(activeId, signal) : Promise.resolve(null), [activeId])
  const detail = useWorkspaceData(load)
  const publication = recent && activeId === recent.id ? recent : detail.data

  async function publish() {
    setConfirm(false)
    setBusy('publish')
    setFailure('')
    try {
      const created = await publicationApi.publish(yearId, label.trim(), specializationId)
      setRecent(created)
      setSelectedId(created.id)
      setLabel('')
      versions.retry()
    } catch (error) {
      setFailure(errorMessage(error))
    } finally {
      setBusy(undefined)
    }
  }

  async function exportCsv(id: string) {
    setBusy('export')
    setFailure('')
    try {
      downloadFile(await publicationApi.csv(id), `curriculum-${id}.csv`)
    } catch (error) {
      setFailure(errorMessage(error))
    } finally {
      setBusy(undefined)
    }
  }

  return <>
    <section className="extractor-panel mapper-card mapper-stack" aria-labelledby="publish-version-title">
      <h2 id="publish-version-title">Publish a version</h2>
      {canPublish ? <form className="publication-filters" onSubmit={(event) => { event.preventDefault(); setConfirm(true) }}>
        <label className="mapper-scope-field">Version name
          <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="e.g. 2026 curriculum review"
            required maxLength={120} disabled={Boolean(busy)} />
        </label>
        <button type="submit" className="extractor-button extractor-button--primary" disabled={Boolean(busy) || !label.trim()}>
          {busy === 'publish' ? 'Publishing…' : 'Publish version'}
        </button>
      </form> : <p className="mapper-muted">Select a major to publish a new version. Earlier program versions remain available here.</p>}
    </section>
    {failure && <Notice kind="error">{failure}</Notice>}
    {versions.error && <Notice kind="error">{versions.error}{' '}
      <button type="button" className="extractor-text-button" onClick={versions.retry}>Retry versions</button></Notice>}
    {!versions.data && !versions.error && !choices.length && <p role="status">Loading published versions…</p>}
    {versions.data && !choices.length && <p className="mapper-muted">No published versions for this scope and academic year.</p>}
    {choices.length > 0 && <div className="extractor-panel mapper-toolbar publication-filters">
      <label className="mapper-scope-field">Published version
        <select value={activeId} onChange={(event) => setSelectedId(event.target.value)}>
          {choices.map((version) => <option key={version.id} value={version.id}>{version.label}</option>)}
        </select>
      </label>
      <button type="button" className="extractor-button" disabled={!publication || Boolean(busy)}
        onClick={() => publication && void exportCsv(publication.id)}>
        <Download size={16} aria-hidden="true" /> {busy === 'export' ? 'Downloading…' : 'Download CSV'}
      </button>
    </div>}
    {!publication && detail.error ? <Notice kind="error">{detail.error}{' '}
      <button type="button" className="extractor-text-button" onClick={detail.retry}>Retry version</button></Notice>
      : !publication && activeId && <p role="status">Loading curriculum map…</p>}
    {publication && <PublishedMatrix key={publication.id} publication={publication} />}
    {confirm && <ConfirmDialog action={{ title: 'Publish this curriculum map?',
      text: `“${label.trim()}” will capture current saved lecturer mappings for ${scopeName}. The map will also list courses with pending or outdated mappings.`,
      label: 'Publish version' }} onCancel={() => setConfirm(false)} onConfirm={() => void publish()} />}
  </>
}

function PublishedMatrix({ publication }: { publication: CurriculumPublication }) {
  const { scope, academicYear, plos, courses } = publication.snapshot
  const [courseId, setCourseId] = useState('')
  const selected = courses.find(({ id }) => id === courseId)

  return <section className="extractor-panel publication-matrix" aria-labelledby="published-matrix-title">
    <header className="mapper-toolbar">
      <div>
        <h2 id="published-matrix-title">{publication.label}</h2>
        <p className="mapper-muted">{scope.name} · {academicYear.label} · Published by {publication.publishedBy}{' '}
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
