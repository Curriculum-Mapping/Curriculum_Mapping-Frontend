import { FileText, ScanText } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { confirmedExport, extractorPath, failureMessage, getCourses, workspacePath } from '../features/extractor/api'
import type { CourseOffering } from '../features/extractor/api'
import { ConfirmDialog, CoursePicker, Notice } from '../features/extractor/controls'
import ExtractorReview from '../features/extractor/ExtractorReview'
import { ReviewPanel, SyllabusPanel } from '../features/extractor/ReviewPanels'
import { useWorkspace } from '../features/extractor/useWorkspace'
import './extractor.css'

type Directory = { courses: CourseOffering[] } | { error: string }

function SelectedExtractor({ courseId, coordinator, onExpired, onGuardChange, onCourseUpdated }: {
  courseId: string
  coordinator: boolean
  onExpired: () => void
  onGuardChange: (id: string, dirty: boolean, busy: boolean) => void
  onCourseUpdated: (course: CourseOffering) => void
}) {
  const { response, retry } = useWorkspace(courseId, onExpired)

  if (!response) return <div className="extractor-loading" role="status">Loading course workspace…</div>
  if ('error' in response) {
    return <Notice kind="error">{response.error}
      <button type="button" className="extractor-text-button" onClick={retry}>Try again</button>
    </Notice>
  }
  return <ExtractorReview workspace={response.data} coordinator={coordinator} onExpired={onExpired} onGuardChange={onGuardChange} onCourseUpdated={onCourseUpdated} />
}

export default function Extractor({ coordinator, onExpired }: { coordinator: boolean; onExpired: () => void }) {
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const [directory, setDirectory] = useState<Directory | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [guard, setGuard] = useState({ id: '', dirty: false, busy: false })
  const [switchTo, setSwitchTo] = useState<string | null>(null)
  const onGuardChange = useCallback((id: string, dirty: boolean, busy: boolean) => setGuard({ id, dirty, busy }), [])

  useEffect(() => {
    const controller = new AbortController()
    getCourses(controller.signal).then((courses) => {
      if (!controller.signal.aborted) setDirectory({ courses })
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setDirectory({ error: failureMessage(error, onExpired) })
    })
    return () => controller.abort()
  }, [attempt, onExpired])

  const courses = directory && 'courses' in directory ? directory.courses : []
  const requested = search.get('courseId')
  const selected = requested ? courses.find(({ id }) => id === requested) : courses.length === 1 ? courses[0] : undefined

  function onCourseUpdated(updated: CourseOffering) {
    setDirectory((prev) => prev && 'courses' in prev
      ? { courses: prev.courses.map((course) => course.id === updated.id ? updated : course) }
      : prev)
  }

  function chooseCourse(id: string) {
    if (id === selected?.id) return
    if (guard.id === selected?.id && guard.dirty) setSwitchTo(id)
    else navigate(extractorPath(id))
  }

  return (
    <div className="extractor">
      <section className="extractor-header" aria-labelledby="extractor-title">
        <div className="extractor-header-copy">
          <div className="extractor-header-icon"><ScanText size={25} aria-hidden="true" /></div>
          <div>
            <h2 id="extractor-title">CLO Extractor &amp; Review</h2>
            <p>Extract learning outcomes and verify them against the original syllabus.</p>
          </div>
        </div>
        <CoursePicker courses={courses} selected={selected} onSelect={chooseCourse}
          disabled={!courses.length || (guard.id === selected?.id && guard.busy)} />
      </section>

      {!directory ? <div className="extractor-loading" role="status">Loading course offerings…</div> : 'error' in directory ? (
        <Notice kind="error">{directory.error}
          <button type="button" className="extractor-text-button" onClick={() => {
            setDirectory(null)
            setAttempt((value) => value + 1)
          }}>Try again</button>
        </Notice>
      ) : selected ? (
        <SelectedExtractor key={selected.id} courseId={selected.id} coordinator={coordinator}
          onExpired={onExpired} onGuardChange={onGuardChange} onCourseUpdated={onCourseUpdated} />
      ) : (
        <>
          {requested && <Notice kind="error">This course offering is unavailable. Choose another course to continue.</Notice>}
          {!courses.length && <Notice>You don’t have an accessible course offering yet. <Link to="/course-workspace">Open Course Workspace</Link></Notice>}
          <div className="extractor-panels extractor-panels--empty">
            <SyllabusPanel page={null} busy={false} onPage={() => undefined} onExpired={onExpired} />
            <ReviewPanel />
          </div>
        </>
      )}
      {switchTo && (
        <ConfirmDialog action={{
          title: 'Switch course offerings?',
          text: 'Your unsaved edits will be discarded. Saved drafts remain available.',
          label: 'Switch course',
        }} onCancel={() => setSwitchTo(null)} onConfirm={() => {
          const destination = switchTo
          setSwitchTo(null)
          navigate(extractorPath(destination))
        }} />
      )}
    </div>
  )
}

export function ConfirmedCloView({ courseId, onExpired }: { courseId: string; onExpired: () => void }) {
  const { response, retry } = useWorkspace(courseId, onExpired)
  if (!response) return <div className="extractor-loading" role="status">Loading confirmed outcomes…</div>
  if ('error' in response) return <Notice kind="error">{response.error}
    <button type="button" className="extractor-text-button" onClick={retry}>Try again</button>
  </Notice>
  const course = response.data
  const set = course.latestConfirmedCloSet

  return (
    <div className="extractor">
      <section className="extractor-panel">
        <div className="extractor-panel-header">
          <span className="extractor-panel-icon"><FileText size={18} aria-hidden="true" /></span>
          <div className="extractor-panel-heading">
            <h2>Confirmed CLOs</h2>
            <p>{course.code} · {course.title}{set && course.currentSyllabus && ` · Syllabus v${course.currentSyllabus.versionNumber}`}</p>
          </div>
          <Link className="extractor-button" to={extractorPath(course.id)}>Open Extractor</Link>
        </div>
        {set ? (
          <div className="extractor-confirmed-body">
            <div className="extractor-confirmed-actions">
              <p>Confirmed version {set.versionNumber} · {set.items.length} {set.items.length === 1 ? 'outcome' : 'outcomes'}</p>
              <a className="extractor-button" href={confirmedExport(set.id, 'csv')} download>Export CSV</a>
              <a className="extractor-button" href={confirmedExport(set.id, 'json')} download>Export JSON</a>
            </div>
            <ol>
              {set.items.map((item, index) => <li key={index}>
                <strong>{item.label || `Outcome ${index + 1}`}</strong><p>{item.statement}</p>
              </li>)}
            </ol>
          </div>
        ) : <p className="extractor-confirmed-body">This syllabus has no confirmed learning outcomes.</p>}
        <div className="extractor-review-footer">
          <Link to={workspacePath(course.id)}>Course Workspace</Link>
        </div>
      </section>
    </div>
  )
}
