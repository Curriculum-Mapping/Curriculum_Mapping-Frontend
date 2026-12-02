import { BookOpen, BookOpenCheck, Check, Search, Trash2, X } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, EmptyState, Modal, PageHeader } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import { api, listAllCourses } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import type { CourseOption } from '../../../services/workspaceService'
import { periodLabel } from '../../../utils/courses'
import { programApi, type Specialization } from '../../majors/api'
import '../courses.css'

type SavedCourse = { id: string; course?: CourseOption }

export default function LecturerSetupPage({ manage = false }: { manage?: boolean }) {
  const load = useCallback(async (signal: AbortSignal) => {
    const [offerings, selection, scopedCourses, majors] = await Promise.all([
      api.courseOptions(undefined, signal), api.selections(signal), manage ? listAllCourses({}, signal) : Promise.resolve([]),
      programApi.specializations(signal),
    ])
    const byId = new Map([...offerings, ...scopedCourses].map((course) => [course.id, course]))
    return { offerings, majors, preferences: selection.preferredSpecializations ?? {},
      saved: selection.courseIds.map((id) => ({ id, course: byId.get(id) })) }
  }, [manage])
  const { data, error, retry } = useWorkspaceData(load, false)

  return <section className={manage ? 'setup-page manage-courses-page' : 'setup-page'}>
    <PageHeader eyebrow={manage ? 'Course workspace' : 'Lecturer course access'} title={manage ? 'Manage my courses' : 'Choose your courses'}
      description={manage ? 'Choose which course offerings appear in your workspace.' : 'Choose at least one course offering in your program to open your workspace.'} />
    {error ? <p role="alert">{error} <Button variant="secondary" onClick={retry}>Try again</Button></p>
      : data ? <SelectionForm key={String(manage)} manage={manage} offerings={data.offerings} initialSaved={data.saved}
        majors={data.majors} initialPreferences={data.preferences} />
        : <p role="status">Loading course offerings…</p>}
  </section>
}

function SelectionForm({ manage, offerings, initialSaved, majors, initialPreferences }: {
  manage: boolean; offerings: CourseOption[]; initialSaved: SavedCourse[]; majors: Specialization[]; initialPreferences: Record<string, string>
}) {
  const { invalidate, selectionSaved } = useApp()
  const navigate = useNavigate()
  const [saved, setSaved] = useState(initialSaved)
  const [preferences, setPreferences] = useState(initialPreferences)
  const [newPreferences, setNewPreferences] = useState<Record<string, string>>({})
  const [chosen, setChosen] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [year, setYear] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  const [removalTarget, setRemovalTarget] = useState<SavedCourse>()
  const [removing, setRemoving] = useState(false)
  const [removalError, setRemovalError] = useState('')
  const busy = pending || removalTarget !== undefined
  const savedIds = new Set(saved.map(({ id }) => id))
  const available = offerings.filter(({ id }) => !savedIds.has(id))
  const years = new Map(offerings.map(({ period }) => [period.academicYearId, period.academicYear]))
  const search = query.trim().toLowerCase()
  const visible = available.filter((course) => (!year || course.period.academicYearId === year)
    && `${course.code} ${course.title} ${periodLabel(course)}`.toLowerCase().includes(search))
  const filtered = Boolean(query || year)
  const canSave = !busy && (chosen.length > 0 || (!manage && saved.length > 0))

  function toggleCourse(id: string, checked: boolean) {
    setError('')
    setStatus('')
    setChosen((previous) => checked ? [...previous, id] : previous.filter((item) => item !== id))
  }

  function requestRemoval(course: SavedCourse) {
    setStatus('')
    setRemovalError('')
    setRemovalTarget(course)
  }

  async function confirmRemoval() {
    if (!removalTarget || removing) return
    setRemovalError('')
    setRemoving(true)
    try {
      await api.removeSelection(removalTarget.id)
      setSaved((previous) => previous.filter(({ id }) => id !== removalTarget.id))
      invalidate()
      setStatus('Course removed from your workspace.')
      setRemovalTarget(undefined)
    } catch (failure) {
      setRemovalError(failure instanceof Error ? failure.message : 'Could not remove the course.')
    } finally {
      setRemoving(false)
    }
  }

  function cancelRemoval() {
    if (!removing) setRemovalTarget(undefined)
  }

  async function submit() {
    if (!canSave) return
    setError('')
    setStatus('')
    setPending(true)
    try {
      const selectedPreferences = Object.fromEntries(chosen.filter((id) => newPreferences[id]).map((id) => [id, newPreferences[id]]))
      const selection = manage ? await api.addSelections(chosen, selectedPreferences) : await api.saveSelections([...savedIds, ...chosen], selectedPreferences)
      selectionSaved(selection)
      if (manage) {
        const known = new Map(saved.map((entry) => [entry.id, entry]))
        for (const course of offerings) known.set(course.id, { id: course.id, course })
        setSaved(selection.courseIds.map((id) => known.get(id) ?? { id }))
        setPreferences(selection.preferredSpecializations ?? {})
        setChosen([])
        setNewPreferences({})
        setStatus(chosen.length === 1 ? 'Course added to your workspace.' : `${chosen.length} courses added to your workspace.`)
      } else {
        navigate('/course-workspace', { replace: true })
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save your courses.')
    } finally {
      setPending(false)
    }
  }

  async function savePreference(courseId: string, specializationId: string) {
    if (busy) return
    setError('')
    setStatus('')
    setPending(true)
    try {
      const selection = await api.addSelections([courseId], { [courseId]: specializationId || null })
      setPreferences(selection.preferredSpecializations ?? {})
      selectionSaved(selection)
      setStatus('Major preference saved.')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save your major preference.')
    } finally {
      setPending(false)
    }
  }

  return <>
    {status && <p className="lecturer-course-feedback" role="status"><Check size={16} aria-hidden="true" />{status}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className={manage ? 'manage-courses-layout' : undefined}>
      {manage && <section className="lecturer-course-panel panel" aria-labelledby="saved-courses-title">
        <header className="lecturer-course-panel-heading">
          <h2 id="saved-courses-title"><BookOpen size={19} aria-hidden="true" />My courses</h2>
          <span>{saved.length} saved</span>
        </header>
        {saved.length ? <ul className="lecturer-course-list lecturer-course-saved-list">
          {saved.map((entry) => <li key={entry.id}>
            {entry.course ? <div className="lecturer-course-choice">
              <CourseOfferingLabel course={entry.course} />
              <MajorPreference course={entry.course} majors={majors} value={preferences[entry.id]} disabled={busy}
                onChange={(id) => void savePreference(entry.id, id)} />
            </div> : <strong>Course offering unavailable</strong>}
            <Button variant="ghost" className="lecturer-course-remove" disabled={busy} onClick={() => requestRemoval(entry)}
              aria-label={entry.course ? `Remove ${entry.course.code} · ${periodLabel(entry.course)}` : 'Remove unavailable course'}>
              <Trash2 aria-hidden="true" />Remove
            </Button>
          </li>)}
        </ul> : <p className="lecturer-course-helper">Courses you save will appear here.</p>}
      </section>}

      <section className="lecturer-course-panel panel" aria-labelledby="available-courses-title">
        <header className="lecturer-course-panel-heading">
          <h2 id="available-courses-title">Available offerings</h2>
          {manage && <span>{filtered ? `${visible.length} of ${available.length}` : `${available.length} available`}</span>}
        </header>
        {available.length > 0 && <div className="form-row lecturer-course-filters">
          <label>Search course offerings
            <span className="lecturer-course-search"><Search size={16} aria-hidden="true" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Course code or title" />
            </span>
          </label>
          {years.size > 1 && <label>Academic year<select value={year} onChange={(event) => setYear(event.target.value)}>
            <option value="">All academic years</option>
            {Array.from(years, ([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></label>}
        </div>}
        {manage && filtered && available.length > 0 && <Button variant="ghost" className="lecturer-course-reset" onClick={() => { setQuery(''); setYear('') }}>
          <X size={14} aria-hidden="true" />Clear filters
        </Button>}
        {visible.length ? <ul className="lecturer-course-list lecturer-course-available-list">
          {visible.map((course) => <li key={course.id}>
            <label className="lecturer-course-option" data-selected={chosen.includes(course.id)}>
              <input type="checkbox" disabled={busy} checked={chosen.includes(course.id)} onChange={(event) => toggleCourse(course.id, event.target.checked)} />
              <CourseOfferingLabel course={course} />
            </label>
            {chosen.includes(course.id) && <MajorPreference course={course} majors={majors} value={newPreferences[course.id]}
              disabled={busy} onChange={(id) => setNewPreferences((previous) => ({ ...previous, [course.id]: id }))} />}
          </li>)}
        </ul> : <EmptyState compact icon={<BookOpenCheck />} title={available.length ? 'No matching courses' : 'No available course offerings'}
          description={available.length ? 'Try a different search or academic year.' : offerings.length
            ? 'All available offerings are already in your workspace.' : 'Course offerings will appear here when your program coordinator creates them.'} />}
        {(!manage || available.length > 0) && <footer className="setup-actions lecturer-course-actions">
          <span role="status">{chosen.length} {manage ? 'new ' : ''}{chosen.length === 1 ? 'offering' : 'offerings'} selected</span>
          <Button disabled={!canSave} onClick={() => void submit()}>
            {pending ? 'Saving…' : manage ? 'Save courses' : 'Save and continue'}
          </Button>
        </footer>}
      </section>
    </div>
    {removalTarget && <Modal title="Remove course from your workspace?" onClose={cancelRemoval}>
      <div className="form-grid">
        {removalTarget.course && <CourseOfferingLabel course={removalTarget.course} />}
        <p>This course will be removed from your saved selections.</p>
        {removalError && <p className="form-error" role="alert">{removalError}</p>}
        <div className="modal-actions">
          <Button variant="secondary" disabled={removing} onClick={cancelRemoval} autoFocus>Cancel</Button>
          <Button variant="danger" disabled={removing} onClick={() => void confirmRemoval()}>{removing ? 'Removing…' : 'Remove'}</Button>
        </div>
      </div>
    </Modal>}
  </>
}

function MajorPreference({ course, majors, value, disabled, onChange }: {
  course: CourseOption; majors: Specialization[]; value?: string; disabled: boolean; onChange: (id: string) => void
}) {
  const options = majors.filter(({ id }) => course.specializationIds?.includes(id))
  if (!options.length) return null

  return <label className="lecturer-major-preference">
    Preferred major
    <select aria-label={`Preferred major for ${course.code} · ${periodLabel(course)}`} disabled={disabled}
      value={options.some(({ id }) => id === value) ? value : ''} onChange={(event) => onChange(event.target.value)}>
      <option value="">No preference</option>
      {options.map(({ id, name, code }) => <option key={id} value={id}>{name} ({code})</option>)}
    </select>
  </label>
}

function CourseOfferingLabel({ course }: { course: CourseOption }) {
  return <span className="lecturer-course-label">
    <strong><span className="lecturer-course-code">{course.code}</span>{' '}{course.title}</strong>
    <small>{periodLabel(course)}</small>
  </span>
}
