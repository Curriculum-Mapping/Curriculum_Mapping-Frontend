import { BookOpen, FileText, ScanText } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { BackButton } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import { api, listAllCourses } from '../../services/api'
import { useDailyAllowance, type AllowanceActions } from '../../services/useDailyAllowance'
import { useWorkspaceData } from '../../services/useWorkspaceData'
import type { Course } from '../../types/domain'
import { featureBackState } from '../../utils/featureNavigation'
import CancelConfirmation from './CancelConfirmation'
import ConfirmedExports from './ConfirmedExports'
import { ConfirmDialog, CoursePicker, Notice } from './controls'
import ExtractorReview from './ExtractorReview'
import { extractorPath } from './navigation'
import './extractor.css'

export default function Extractor() {
  const { profile } = useApp()
  const allowance = useDailyAllowance('extraction')
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [guard, setGuard] = useState({ id: '', dirty: false, busy: false })
  const [switchTo, setSwitchTo] = useState<string | null>(null)
  const [pendingBack, setPendingBack] = useState<{ locationKey: string; goBack: () => void } | null>(null)
  const onGuardChange = useCallback((id: string, dirty: boolean, busy: boolean) => setGuard({ id, dirty, busy }), [])
  const load = useCallback((signal: AbortSignal) => listAllCourses({}, signal), [])
  const { data, error, retry } = useWorkspaceData(load)

  const offerings = data ?? []
  const requested = search.get('courseId')
  const selected = requested ? offerings.find(({ id }) => id === requested) : offerings.length === 1 ? offerings[0] : undefined
  const confirmed = search.get('view') === 'confirmed'
  const unsavedReview = !confirmed && guard.id === selected?.id && guard.dirty

  const coursePicker = !!offerings.length && (
    <div className="extractor-course-bar">
      <CoursePicker courses={offerings} selected={selected} disabled={guard.id === selected?.id && guard.busy}
        onSelect={(id) => {
          if (id === selected?.id) return
          if (guard.id === selected?.id && guard.dirty) setSwitchTo(id)
          else navigate(extractorPath(id), { state: featureBackState('/extractor') })
        }} />
    </div>
  )

  return (
    <section className="extractor" aria-labelledby="extractor-title">
      <BackButton feature="/extractor" onNavigate={(goBack) => {
        if (unsavedReview) setPendingBack({ locationKey: location.key, goBack })
        else goBack()
      }} />
      <header className="extractor-header">
        <div className="extractor-header-copy">
          <div className="extractor-header-icon"><ScanText size={26} aria-hidden="true" /></div>
          <div>
            <h1 id="extractor-title">Syllabus extractor</h1>
            <p>{profile?.role === 'LECTURER' ? 'Extract CLOs from a syllabus or enter them manually.'
              : 'Upload a syllabus, extract outcomes, and review them against the source document.'}</p>
            <p role="status">{allowance.label}</p>
          </div>
        </div>
      </header>

      {!confirmed && selected && location.state?.confirmationReopened && <Notice kind="success">Confirmation cancelled. The outcomes are available in the reopened draft.</Notice>}
      {error ? <Notice kind="error">{error} <button type="button" className="extractor-text-button" onClick={retry}>Try again</button></Notice>
      : !data ? <p role="status">Loading course offerings…</p> : selected ? (
        <SelectedExtractor key={selected.id + ':' + confirmed} courseId={selected.id} confirmed={confirmed}
          coursePicker={coursePicker} onGuardChange={onGuardChange} allowance={allowance} />
      ) : (
        <>
          {coursePicker}
          <>
              {requested && <Notice kind="error">This course offering is unavailable. Choose another course to continue.</Notice>}
              <section className="extractor-panel extractor-start">
                <div className="extractor-panel-empty">
                  <span className="extractor-empty-icon"><BookOpen size={25} aria-hidden="true" /></span>
                  <h2>{offerings.length ? 'Choose a course to get started' : 'No course offerings available'}</h2>
              <p>{offerings.length ? 'Select a course to start or continue a review.'
                : profile?.role === 'LECTURER' ? 'Add course offerings from Manage my courses.' : 'Create a course offering to use the extractor.'}</p>
              {offerings.length === 0 && (profile?.role === 'PROGRAM_COORDINATOR'
                ? <Link className="extractor-button" to="/course-overview">Course overview</Link>
                : <Link className="extractor-button" to="/manage-courses">Manage my courses</Link>)}
                </div>
              </section>
          </>
        </>
      )}
      {switchTo && <ConfirmDialog
        action={{ title: 'Switch course offerings?', text: 'Your unsaved edits will be discarded. Saved drafts remain available.', label: 'Switch course' }}
        onCancel={() => setSwitchTo(null)} onConfirm={() => {
          navigate(extractorPath(switchTo), { state: featureBackState('/extractor') })
          setSwitchTo(null)
        }} />}
      {unsavedReview && pendingBack?.locationKey === location.key && <ConfirmDialog
        action={{ title: 'Leave this review?', text: 'Your unsaved edits will be discarded.', label: 'Leave review' }}
        onCancel={() => setPendingBack(null)} onConfirm={() => {
          setPendingBack(null)
          pendingBack.goBack()
        }} />}
    </section>
  )
}

function SelectedExtractor({ courseId, confirmed, coursePicker, onGuardChange, allowance }: {
  courseId: string; confirmed: boolean; coursePicker: ReactNode; allowance: AllowanceActions
  onGuardChange: (id: string, dirty: boolean, busy: boolean) => void
}) {
  const load = useCallback((signal: AbortSignal) => api.courseDetail(courseId, signal), [courseId])
  const { data, error, retry } = useWorkspaceData(load)
  const [editorKey, setEditorKey] = useState(0)
  if (error) return <>{coursePicker}<Notice kind="error">{error} <button type="button" className="extractor-text-button" onClick={retry}>Try again</button></Notice></>
  if (!data) return <>{coursePicker}<p role="status">Loading syllabus workspace…</p></>
  if (confirmed) return <>{coursePicker}<ConfirmedCloView course={data} /></>
  return <ExtractorReview key={editorKey} course={data} coursePicker={coursePicker} onGuardChange={onGuardChange} allowance={allowance}
    onReload={() => { retry(); setEditorKey((key) => key + 1) }} />
}

function ConfirmedCloView({ course }: { course: Course }) {
  const set = course.latestConfirmedSet

  return (
    <section className="extractor-panel extractor-confirmed-panel">
      <div className="extractor-panel-header">
        <span className="extractor-panel-icon"><FileText size={18} aria-hidden="true" /></span>
        <div className="extractor-panel-heading"><h2>Confirmed CLOs</h2><p>{course.code} · {course.title}</p></div>
      </div>
      <div className="extractor-confirmed-body">
        {set ? (
          <>
            <div className="extractor-confirmed-actions">
              <p>{course.syllabus?.type === 'MANUAL' && 'Manual entry · '}Version {set.versionNumber} · {set.items.length} outcomes</p>
              <ConfirmedExports setId={set.id} className="extractor-button" />
              <Link className="extractor-button" to={`/mapper?courseId=${encodeURIComponent(course.id)}`}>Open Mapper</Link>
              <CancelConfirmation key={set.id} course={course} />
            </div>
            <ol>{set.items.map((item, index) => <li key={index}><strong>{item.label || `CLO ${index + 1}`}</strong><p>{item.statement}</p></li>)}</ol>
          </>
        ) : <p>This course has no confirmed learning outcomes.</p>}
      </div>
    </section>
  )
}
