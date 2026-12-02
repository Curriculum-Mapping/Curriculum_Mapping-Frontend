import { BookOpen, Check, ChevronDown, ClipboardList, Save, Sparkles, Workflow } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useApp } from '../../context/AppContext'
import { listAllCourses } from '../../services/api'
import { useWorkspaceData } from '../../services/useWorkspaceData'
import { WorkspaceError } from '../../services/workspaceService'
import { periodLabel } from '../../utils/courses'
import { ConfirmDialog, CoursePicker, Notice } from '../extractor/controls'
import { extractorPath } from '../extractor/navigation'
import { errorMessage, mapperApi } from './api'
import type { MappingLink, MappingState, Plo } from './api'
import MapperDirectory from './MapperDirectory'
import { MappingComparison, PloCoverage } from './MappingComparison'
import { PloCatalog } from './PloCatalog'
import '../extractor/extractor.css'
import './mapper.css'

const loadCourses = (signal: AbortSignal) => listAllCourses({}, signal)

export default function MapperPage() {
  const { profile } = useApp()
  const [search, setSearch] = useSearchParams()
  const [catalogChanges, setCatalogChanges] = useState<Plo[]>([])
  const [courseRevision, setCourseRevision] = useState(0)
  const [guard, setGuard] = useState({ busy: false, dirty: false })
  const [nextCourse, setNextCourse] = useState<string | null>(null)
  const coordinator = profile?.role === 'PROGRAM_COORDINATOR'
  const courses = useWorkspaceData(loadCourses)
  const loadCatalog = useCallback((signal: AbortSignal) => coordinator ? mapperApi.catalog(signal) : Promise.resolve([]), [coordinator])
  const catalog = useWorkspaceData(loadCatalog, false)
  const courseId = search.get('courseId')
  const offerings = courses.data ?? []
  const requested = offerings.find(({ id }) => id === courseId)
  const selected = requested ?? (coordinator || (!courseId && offerings.length === 1) ? offerings[0] : undefined)
  const plos = catalog.data && [...new Map([...catalog.data, ...catalogChanges].map((plo) => [plo.id, plo])).values()]
  function recordPlo(plo: Plo) {
    setCatalogChanges((previous) => [...previous.filter(({ id }) => id !== plo.id), plo])
  }
  const catalogAction = coordinator && profile && (catalog.error ? <button type="button" className="extractor-button" onClick={catalog.retry}>Retry PLO catalog</button>
    : plos ? <PloCatalog plos={plos} majorName={profile.program.name} onSaved={(plo) => {
      recordPlo(plo)
      setCourseRevision((value) => value + 1)
    }} />
      : <p className="mapper-muted" role="status">Loading PLO catalog…</p>)

  function openCourse(id: string) {
    setSearch({ courseId: id })
  }

  function chooseCourse(id: string) {
    if (guard.busy || id === selected?.id) return
    if (guard.dirty) setNextCourse(id)
    else openCourse(id)
  }

  const coursePicker = <CoursePicker courses={offerings} selected={selected} disabled={guard.busy} onSelect={chooseCourse} />
  const selectedCourse = selected && <SelectedCourse key={selected.id} courseId={selected.id} coordinator={coordinator}
    courseRevision={courseRevision} onGuardChange={setGuard} />

  return <section className="extractor mapper" aria-labelledby="mapper-title">
    <header className={coordinator ? 'mapper-coordinator-header' : 'extractor-header'}>
      <div className="extractor-header-copy">
        <div className="extractor-header-icon"><Workflow size={26} aria-hidden="true" /></div>
        <div><h1 id="mapper-title">CLO–PLO Mapper</h1>
          <p>{coordinator ? 'Manage your major’s PLOs and review course coverage.' : 'Compare confirmed CLOs with your major’s PLOs.'}</p></div>
      </div>
      {catalogAction}
    </header>
    {catalog.error && coordinator && <Notice kind="error">{catalog.error}</Notice>}
    {courseId && courses.data && !requested && <Notice kind="error">This course offering is unavailable.</Notice>}
    {coordinator ? <div className={`mapper-directory${selected ? ' mapper-directory--active' : ''}`}>
      <MapperDirectory courses={courses.data} error={courses.error} retry={courses.retry} selectedId={selected?.id}
        disabled={guard.busy} onSelect={chooseCourse} />
      {selected && <div className="mapper-pc-course">
        <header className="extractor-panel mapper-toolbar mapper-pc-selected">
          <div className="mapper-pc-selected-title"><h2>{selected.code} · {selected.title}</h2>
            <p className="mapper-muted">{periodLabel(selected)}</p></div>
          <div className="mapper-pc-mobile-picker">{coursePicker}</div>
        </header>
        {selectedCourse}
      </div>}
    </div> : <>
      {courses.error ? <Notice kind="error">{courses.error}{' '}
        <button type="button" className="extractor-text-button" onClick={courses.retry}>Retry courses</button></Notice>
        : !courses.data ? <p role="status">Loading course offerings…</p>
          : <div className="extractor-course-bar mapper-course-bar">{offerings.length ? coursePicker : <p>No course offerings are available.</p>}</div>}
      {!selected && offerings.length > 0 && <div className="extractor-panel mapper-empty">
        <span className="extractor-empty-icon"><BookOpen size={22} aria-hidden="true" /></span>
        <h2>Choose a course offering</h2>
        <p>Select a course to review and map its confirmed CLOs.</p>
      </div>}
      {selectedCourse}
    </>}
    {nextCourse !== null && <ConfirmDialog action={{ title: 'Switch course offerings?',
      text: 'Your unsaved changes will be discarded.', label: 'Switch course' }}
      onCancel={() => setNextCourse(null)} onConfirm={() => { openCourse(nextCourse); setNextCourse(null) }} />}
  </section>
}

type MappingGuard = { busy: boolean; dirty: boolean }

function SelectedCourse({ courseId, coordinator, courseRevision, onGuardChange }: {
  courseId: string; coordinator: boolean; courseRevision: number
  onGuardChange: (guard: MappingGuard) => void
}) {
  const load = useCallback((signal: AbortSignal) => mapperApi.course(courseId, signal), [courseId])
  const { data, error, retry } = useWorkspaceData(load, true, courseRevision)
  if (error) return <Notice kind="error">{error}{' '}
    <button type="button" className="extractor-text-button" onClick={retry}>Reload course</button></Notice>
  if (!data) return <p role="status">Loading course mapping…</p>
  return <CourseMapping key={data.inputVersion + ':' + data.revision} courseId={courseId} initial={data} coordinator={coordinator}
    reload={retry} onGuardChange={onGuardChange} />
}

function CourseMapping({ courseId, initial, coordinator, reload, onGuardChange }: {
  courseId: string; initial: MappingState; coordinator: boolean
  reload: () => void; onGuardChange: (guard: MappingGuard) => void
}) {
  const [state, setState] = useState(initial)
  const [links, setLinks] = useState(initial.links)
  const [suggestions, setSuggestions] = useState<MappingLink[]>()
  const [action, setAction] = useState('')
  const [feedback, setFeedback] = useState('')
  const [failure, setFailure] = useState<{ message: string; conflict: boolean }>()
  const { confirmed, major, majorPlos, status } = state
  const ready = Boolean(confirmed?.items.length && majorPlos.length)
  const dirty = links !== state.links
  const busy = Boolean(action)

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => {
    onGuardChange({ busy, dirty })
    return () => onGuardChange({ busy: false, dirty: false })
  }, [busy, dirty, onGuardChange])

  async function run(label: string, operation: () => Promise<void>) {
    setAction(label)
    setFailure(undefined)
    setFeedback('')
    try {
      await operation()
    } catch (error) {
      setFailure({ message: errorMessage(error), conflict: error instanceof WorkspaceError && error.code === 'MAPPING_CHANGED' })
    } finally {
      setAction('')
    }
  }

  function generate() {
    void run('Comparing outcomes with Gemini…', async () => {
      const result = await mapperApi.suggest(courseId, state.inputVersion)
      setSuggestions(result.links)
      if (!result.links.length) setFeedback('Gemini found no clear matches.')
    })
  }

  function save() {
    void run('Saving mapping…', async () => {
      const saved = await mapperApi.save(courseId, state, links)
      setState(saved)
      setLinks(saved.links)
      setSuggestions(undefined)
    })
  }

  const linkedPairs = new Set(links.map(({ cloId, ploId }) => `${cloId}:${ploId}`))
  const newSuggestions = suggestions?.filter(({ cloId, ploId }) => !linkedPairs.has(`${cloId}:${ploId}`)) ?? []

  const notices = <>
    {status === 'NEEDS_REVIEW' && <Notice>The CLO set or major PLO scope has changed. Review the mapping against the current outcomes.</Notice>}
    {failure && <Notice kind="error">{failure.message}{' '}
      {failure.conflict && <button type="button" className="extractor-text-button" onClick={reload}>Reload course</button>}</Notice>}
    {feedback && <Notice kind="success">{feedback}</Notice>}
    {action && <p className="mapper-progress" role="status">{action}</p>}
  </>

  if (coordinator) return <>
    {notices}
    <PloCoverage plos={majorPlos} links={state.links} status={status} majorName={major.name} coordinator />
    <details className="extractor-panel mapper-pc-review">
      <summary className="mapper-toolbar">
        <span className="mapper-panel-title">
          <span className="extractor-panel-icon"><ClipboardList size={19} aria-hidden="true" /></span>
          <span><strong>Review CLO mappings</strong>
            <span className="mapper-muted">{confirmed?.items.length
              ? `${confirmed.items.length} confirmed CLOs · Version ${confirmed.versionNumber}` : 'No confirmed CLOs'}</span></span>
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      {confirmed && ready ? <MappingComparison confirmed={confirmed} plos={majorPlos}
        links={state.links} editable={false} busy={false} onChange={setLinks} />
        : <div className="mapper-empty">
          <p>{confirmed?.items.length ? 'Add PLOs to the major catalog before reviewing links.'
            : 'The course needs confirmed CLOs before it can be mapped.'}</p>
          {!confirmed?.items.length && <Link className="extractor-button" to={extractorPath(courseId)}>Open Extractor</Link>}
        </div>}
    </details>
  </>

  return <>
    {notices}
    <div className="mapper-workspace">
      <aside className="mapper-rail" aria-label="Program learning outcomes">
        <PloCoverage plos={majorPlos} links={state.links} status={status} majorName={major.name} />
      </aside>
      <section className="extractor-panel mapper-review" aria-labelledby="mapper-comparison">
        <div className="mapper-toolbar">
          <div className="mapper-panel-title">
            <span className="extractor-panel-icon"><ClipboardList size={19} aria-hidden="true" /></span>
            <div><h2 id="mapper-comparison">Compare outcomes</h2>
              {confirmed && <p className="mapper-muted">{confirmed.items.length} confirmed CLOs · Version {confirmed.versionNumber}</p>}</div>
          </div>
          {ready && <div className="mapper-actions">
            <button type="button" className="extractor-button" onClick={generate} disabled={busy || failure?.conflict}>
              <Sparkles size={16} aria-hidden="true" /> Suggest with Gemini
            </button>
            {newSuggestions.length > 0 && <button type="button" className="extractor-button"
              disabled={busy || failure?.conflict} onClick={() => setLinks([...links, ...newSuggestions])}>
              Add {newSuggestions.length} suggested {newSuggestions.length === 1 ? 'link' : 'links'}
            </button>}
          </div>}
        </div>
        {confirmed && ready ? <MappingComparison confirmed={confirmed} plos={majorPlos}
          links={links} suggestions={suggestions} editable busy={busy} onChange={setLinks} />
          : <div className="mapper-empty">
            <span className="extractor-empty-icon"><ClipboardList size={22} aria-hidden="true" /></span>
            <h3>{!confirmed?.items.length ? 'Confirm the course CLOs first' : 'No PLOs in this major'}</h3>
            <p>{!confirmed?.items.length ? 'Review and confirm the learning outcomes in Extractor to start mapping.'
              : 'The Program Coordinator manages the major’s PLO catalog.'}</p>
            {!confirmed?.items.length && <Link className="extractor-button" to={extractorPath(courseId)}>Open Extractor</Link>}
          </div>}
        {ready && <div className="mapper-save-bar">
          <p className="mapper-save-status" role="status">{dirty ? 'Unsaved mapping changes' : status === 'SAVED'
            ? <><Check size={16} aria-hidden="true" /> Mapping saved</> : status === 'NEEDS_REVIEW' ? 'Review and save these links' : 'Mapping has not been saved'}</p>
          <div className="mapper-actions">
            {dirty && <button type="button" className="extractor-button" disabled={busy} onClick={() => setLinks(state.links)}>Discard changes</button>}
            <button type="button" className="extractor-button extractor-button--primary" onClick={save}
              disabled={busy || failure?.conflict || (!dirty && status === 'SAVED')}>
              <Save size={16} aria-hidden="true" /> Save mapping
            </button>
          </div>
        </div>}
      </section>
    </div>
  </>
}
