import { Archive, BookOpen, Check, ChevronDown, ClipboardList, Save, Sparkles, Workflow } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useApp } from '../../context/AppContext'
import { listAllCourses } from '../../services/api'
import { useDailyAllowance, type AllowanceActions } from '../../services/useDailyAllowance'
import { useWorkspaceData } from '../../services/useWorkspaceData'
import { WorkspaceError } from '../../services/workspaceService'
import { periodLabel } from '../../utils/courses'
import { ConfirmDialog, CoursePicker, Notice } from '../extractor/controls'
import { extractorPath } from '../extractor/navigation'
import { programApi } from '../majors/api'
import { errorMessage, mapperApi } from './api'
import type { MappingLink, MappingState } from './api'
import MapperDirectory from './MapperDirectory'
import { MappingComparison, PloCoverage } from './MappingComparison'
import { PloCatalog } from './PloCatalog'
import { MajorPicker } from './MajorPicker'
import '../extractor/extractor.css'
import './mapper.css'

export default function MapperPage() {
  const { profile } = useApp()
  const allowance = useDailyAllowance('mapping')
  const openPloCatalog = useLocation().state?.openPloCatalog === true
  const [search, setSearch] = useSearchParams()
  const [courseRevision, setCourseRevision] = useState(0)
  const [guard, setGuard] = useState({ busy: false, dirty: false })
  const [pendingNavigation, setPendingNavigation] = useState<{ search: URLSearchParams; target: 'course' | 'major' }>()
  const coordinator = profile?.role === 'PROGRAM_COORDINATOR'
  const specializations = useWorkspaceData(programApi.specializations)
  const majors = specializations.data ?? []
  const requestedMajor = majors.find(({ id }) => id === search.get('specializationId'))
  const directoryMajorId = coordinator ? requestedMajor?.id : undefined
  const needsMajor = majors.length > 0
  const directoryReady = !coordinator || Boolean(specializations.data && (!needsMajor || directoryMajorId))
  const loadCourses = useCallback((signal: AbortSignal) =>
    directoryReady ? listAllCourses({ specializationId: directoryMajorId }, signal) : Promise.resolve([]), [directoryReady, directoryMajorId])
  const courses = useWorkspaceData(loadCourses)
  const courseId = search.get('courseId')
  const offerings = courses.data ?? []
  const requested = offerings.find(({ id }) => id === courseId)
  const selected = requested ?? (coordinator || (!courseId && offerings.length === 1) ? offerings[0] : undefined)
  const eligibleMajors = coordinator ? majors : majors.filter(({ id }) => selected?.specializationIds?.includes(id))
  const selectedMajor = coordinator ? requestedMajor : eligibleMajors.find(({ id }) => id === requestedMajor?.id)
    ?? eligibleMajors.find(({ id }) => id === selected?.preferredSpecializationId)
    ?? (eligibleMajors.length === 1 ? eligibleMajors[0] : undefined)
  const specializationId = selectedMajor?.id
  const scopeReady = Boolean(specializations.data && (!needsMajor || specializationId))

  function changeSelection(next: URLSearchParams, target: 'course' | 'major') {
    if (guard.busy) return
    if (guard.dirty) setPendingNavigation({ search: next, target })
    else setSearch(next)
  }

  function chooseSpecialization(id: string) {
    if (id === specializationId) return
    const next = new URLSearchParams(search)
    next.set('specializationId', id)
    if (selected) {
      if (selected.specializationIds?.includes(id)) next.set('courseId', selected.id)
      else next.delete('courseId')
    }
    changeSelection(next, 'major')
  }

  function chooseCourse(id: string) {
    if (id === selected?.id) return
    const next = new URLSearchParams(search)
    next.set('courseId', id)
    if (!coordinator) {
      const course = offerings.find((offering) => offering.id === id)
      if (course?.preferredSpecializationId) next.set('specializationId', course.preferredSpecializationId)
      else if (specializationId && course?.specializationIds?.includes(specializationId)) next.set('specializationId', specializationId)
      else next.delete('specializationId')
    }
    changeSelection(next, 'course')
  }

  const coursePicker = <CoursePicker courses={offerings} selected={selected} disabled={guard.busy} onSelect={chooseCourse} />
  const majorPicker = <MajorPicker majors={eligibleMajors} selectedId={specializationId}
    disabled={guard.busy} onChange={chooseSpecialization} />
  const selectedCourse = scopeReady && selected && <SelectedCourse key={`${specializationId ?? ''}:${selected.id}`} courseId={selected.id}
    specializationId={specializationId} coordinatorId={coordinator ? profile.id : undefined}
    courseRevision={courseRevision} guard={guard} onGuardChange={setGuard} allowance={allowance} />

  return <section className="extractor mapper" aria-labelledby="mapper-title">
    <header className={coordinator ? 'mapper-coordinator-header' : 'extractor-header'}>
      <div className="extractor-header-copy">
        <div className="extractor-header-icon"><Workflow size={26} aria-hidden="true" /></div>
        <div><h1 id="mapper-title">CLO–PLO Mapper</h1>
          <p>{coordinator ? profile.program.name : 'Compare confirmed CLOs with your program’s PLOs.'}</p>
          <p role="status">{allowance.label}</p></div>
      </div>
      {coordinator && <div className="mapper-scope-actions">
        {majorPicker}
        <Link className="extractor-button" to={{ pathname: '/mapper/publications',
          search: specializationId ? new URLSearchParams({ specializationId }).toString() : '' }}>
          <Archive size={16} aria-hidden="true" /> Published maps
        </Link>
        {specializations.data && <PloCatalog programName={profile.program.name} majors={majors} selectedMajor={selectedMajor}
          initiallyOpen={openPloCatalog} onSelectMajor={chooseSpecialization}
          onSaved={() => setCourseRevision((value) => value + 1)} />}
      </div>}
    </header>
    {specializations.error ? <Notice kind="error">{specializations.error}{' '}
      <button type="button" className="extractor-text-button" onClick={specializations.retry}>Retry majors</button></Notice>
      : !specializations.data && <p role="status">Loading majors…</p>}
    {directoryReady && courseId && courses.data && !requested && <Notice kind="error">This course offering is unavailable.</Notice>}
    {directoryReady && (coordinator ? <div className={`mapper-directory${selected ? ' mapper-directory--active' : ''}`}>
      <MapperDirectory key={specializationId} courses={courses.data} error={courses.error} retry={courses.retry} selectedId={selected?.id}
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
          : <div className="extractor-course-bar mapper-course-bar">
            {offerings.length ? coursePicker : <p>No course offerings are available.</p>}
            {majorPicker}
          </div>}
      {selected && needsMajor && eligibleMajors.length === 0 &&
        <Notice>This course needs a major assignment from your program coordinator before it can be mapped.</Notice>}
      {!selected && offerings.length > 0 && <div className="extractor-panel mapper-empty">
        <span className="extractor-empty-icon"><BookOpen size={22} aria-hidden="true" /></span>
        <h2>Choose a course offering</h2>
        <p>Select a course to review and map its confirmed CLOs.</p>
      </div>}
      {selectedCourse}
    </>)}
    {pendingNavigation && <ConfirmDialog action={{ title: `Switch ${pendingNavigation.target}?`,
      text: 'Your unsaved changes will be discarded.', label: `Switch ${pendingNavigation.target}` }}
      onCancel={() => setPendingNavigation(undefined)} onConfirm={() => {
        setSearch(pendingNavigation.search)
        setPendingNavigation(undefined)
      }} />}
  </section>
}

type MappingGuard = { busy: boolean; dirty: boolean }

function SelectedCourse({ courseId, specializationId, coordinatorId, courseRevision, guard, onGuardChange, allowance }: {
  courseId: string; specializationId?: string; coordinatorId?: string; courseRevision: number; allowance: AllowanceActions
  guard: MappingGuard; onGuardChange: (guard: MappingGuard) => void
}) {
  const [lecturerId, setLecturerId] = useState<string>()
  const [pendingLecturerId, setPendingLecturerId] = useState<string>()
  const load = useCallback((signal: AbortSignal) => mapperApi.course(courseId, signal, specializationId, lecturerId), [courseId, specializationId, lecturerId])
  const { data, error, retry } = useWorkspaceData(load, true, courseRevision)
  if (error) return <Notice kind="error">{error}{' '}
    <button type="button" className="extractor-text-button" onClick={lecturerId ? () => setLecturerId(undefined) : retry}>Reload course</button></Notice>
  if (!data) return <p role="status">Loading course mapping…</p>
  return <>
    {coordinatorId && <label className="mapper-scope-field">
      Syllabus workspace
      <span className="mapper-scope-select">
        <select value={data.lecturer?.id ?? coordinatorId} disabled={guard.busy} onChange={(event) => {
          if (guard.dirty) setPendingLecturerId(event.target.value)
          else setLecturerId(event.target.value)
        }}>
          <option value={coordinatorId}>My syllabus</option>
          {data.lecturers?.filter(({ id }) => id !== coordinatorId)
            .map(({ id, displayName }) => <option key={id} value={id}>{displayName}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </span>
    </label>}
    <CourseMapping key={`${data.lecturer?.id ?? ''}:${data.inputVersion}:${data.revision}`} courseId={courseId}
      initial={data} coordinator={Boolean(coordinatorId)} readOnly={Boolean(coordinatorId && data.lecturer?.id !== coordinatorId)}
      specializationId={specializationId} reload={retry} onGuardChange={onGuardChange} allowance={allowance} />
    {pendingLecturerId && <ConfirmDialog action={{ title: 'Switch syllabus workspace?',
      text: 'Your unsaved changes will be discarded.', label: 'Switch workspace' }}
      onCancel={() => setPendingLecturerId(undefined)} onConfirm={() => {
        setLecturerId(pendingLecturerId)
        setPendingLecturerId(undefined)
      }} />}
  </>
}

function CourseMapping({ courseId, specializationId, initial, coordinator, readOnly, reload, onGuardChange, allowance }: {
  courseId: string; specializationId?: string; initial: MappingState; coordinator: boolean; readOnly: boolean; allowance: AllowanceActions
  reload: () => void; onGuardChange: (guard: MappingGuard) => void
}) {
  const [state, setState] = useState(initial)
  const [links, setLinks] = useState(initial.links)
  const [suggestions, setSuggestions] = useState<MappingLink[]>()
  const [action, setAction] = useState('')
  const submitting = useRef(false)
  const suggestionKey = useRef<string | undefined>(undefined)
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
    if (submitting.current) return
    submitting.current = true
    setAction(label)
    setFailure(undefined)
    setFeedback('')
    try {
      await operation()
    } catch (error) {
      setFailure({ message: errorMessage(error), conflict: error instanceof WorkspaceError && error.code === 'MAPPING_CHANGED' })
    } finally {
      submitting.current = false
      setAction('')
    }
  }

  function generate() {
    if (allowance.exhausted) return
    void run('Comparing outcomes with Gemini…', async () => {
      suggestionKey.current ??= crypto.randomUUID()
      try {
        const result = await mapperApi.suggest(courseId, state.inputVersion, suggestionKey.current, specializationId)
        suggestionKey.current = undefined
        setSuggestions(result.links)
        if (!result.links.length) setFeedback('Gemini found no clear matches.')
      } catch (error) {
        if (!(error instanceof WorkspaceError)
          || !['NETWORK_ERROR', 'INVALID_RESPONSE', 'MAPPING_IN_PROGRESS', 'SERVER_ERROR'].includes(error.code)) {
          suggestionKey.current = undefined
        }
        throw error
      } finally {
        allowance.refresh()
      }
    })
  }

  function save() {
    void run('Saving mapping…', async () => {
      const saved = await mapperApi.save(courseId, state, links, specializationId)
      setState(saved)
      setLinks(saved.links)
      setSuggestions(undefined)
    })
  }

  const linkedPairs = new Set(links.map(({ cloId, ploId }) => `${cloId}:${ploId}`))
  const newSuggestions = suggestions?.filter(({ cloId, ploId }) => !linkedPairs.has(`${cloId}:${ploId}`)) ?? []

  const notices = <>
    {status === 'NEEDS_REVIEW' && <Notice>The confirmed CLOs or the PLO catalog changed. Review the mapping against the current outcomes.</Notice>}
    {failure && <Notice kind="error">{failure.message}{' '}
      {failure.conflict && <button type="button" className="extractor-text-button" onClick={reload}>Reload course</button>}</Notice>}
    {feedback && <Notice kind="success">{feedback}</Notice>}
    {action && <p className="mapper-progress" role="status">{action}</p>}
  </>

  if (readOnly) return <>
    {notices}
    <Notice>Choose My syllabus to start mapping your own confirmed CLOs.</Notice>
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
        links={state.links} editable={false} busy={false} />
        : <div className="mapper-empty">
          <p>{confirmed?.items.length ? 'Add PLOs to the selected catalog before reviewing links.'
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
          <div className="mapper-actions">
            <button type="button" className="extractor-button" onClick={generate} disabled={!ready || busy || failure?.conflict || allowance.exhausted}>
              <Sparkles size={16} aria-hidden="true" /> Start Mapping
            </button>
            {newSuggestions.length > 0 && <button type="button" className="extractor-button"
              disabled={busy || failure?.conflict} onClick={() => setLinks([...links, ...newSuggestions])}>
              Add {newSuggestions.length} suggested {newSuggestions.length === 1 ? 'link' : 'links'}
            </button>}
          </div>
        </div>
        {confirmed && ready ? <MappingComparison confirmed={confirmed} plos={majorPlos}
          links={links} suggestions={suggestions} editable busy={busy} onChange={setLinks} />
          : <div className="mapper-empty">
            <span className="extractor-empty-icon"><ClipboardList size={22} aria-hidden="true" /></span>
            <h3>{!confirmed?.items.length ? 'Confirm the course CLOs first' : 'No PLOs available'}</h3>
            <p>{!confirmed?.items.length ? 'Review and confirm the learning outcomes in Extractor to start mapping.'
              : coordinator ? 'Add PLOs to the selected catalog to start mapping.' : 'Your program coordinator can add PLOs to this catalog.'}</p>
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
