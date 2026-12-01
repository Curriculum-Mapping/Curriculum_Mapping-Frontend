import { BookOpenText, Clock3, Edit3, FileText, GraduationCap, History, ScanText } from 'lucide-react'
import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button, EmptyState, Modal } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import { api, listAllCourses } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import type { Course, CourseInput, Syllabus } from '../../../types/domain'
import { downloadFile } from '../../../utils/downloads'
import { periodLabel } from '../../../utils/courses'
import CancelConfirmation from '../../extractor/CancelConfirmation'
import { CoursePicker } from '../../extractor/controls'
import ConfirmedExports from '../../extractor/ConfirmedExports'
import { extractorPath } from '../../extractor/navigation'
import CourseForm from '../components/CourseForm'
import CourseStatusBadge from '../components/CourseStatusBadge'
import '../courses.css'

type Tab = 'syllabus' | 'confirmed' | 'drafts' | 'history'

export default function CourseDetailPage() {
  const { courseId = '' } = useParams()
  const load = useCallback((signal: AbortSignal) => api.courseDetail(courseId, signal), [courseId])
  const { data, error, retry } = useWorkspaceData(load)
  if (error) return <EmptyState icon={<FileText />} title="Course unavailable" description={error}
    action={<><button className="button secondary" type="button" onClick={retry}>Try again</button><Link className="button primary" to="/course-workspace?browse=1">Return to directory</Link></>} />
  if (!data) return <p role="status">Loading course workspace…</p>
  return <CourseDetail key={courseId} course={data} />
}

function CourseDetail({ course }: { course: Course }) {
  const { profile, invalidate } = useApp()
  const navigate = useNavigate()
  const loadCourses = useCallback((signal: AbortSignal) => listAllCourses({}, signal), [])
  const switcher = useWorkspaceData(loadCourses)
  const [tab, setTab] = useState<Tab>('syllabus')
  const [editing, setEditing] = useState(false)
  const currentSet = course.latestConfirmedSet
  const reviewLink = extractorPath(course.id)
  const tabs: Array<{ id: Tab; label: string; count?: number }> = [
    { id: 'syllabus', label: 'Current syllabus' },
    { id: 'confirmed', label: 'Confirmed CLOs', count: currentSet?.items.length ?? 0 },
    { id: 'drafts', label: 'Review draft', count: course.draft ? 1 : 0 },
    { id: 'history', label: 'History' },
  ]

  async function save({ code, title, credits, studyHours, description }: CourseInput) {
    await api.updateCourse(course.id, { code, title, credits, studyHours, description })
    setEditing(false)
    invalidate()
  }

  return <section className="course-detail-page">
    {switcher.data && switcher.data.length > 1 && <div className="extractor-course-bar">
      <CoursePicker courses={switcher.data} selected={course} disabled={false}
        onSelect={(id) => { if (id !== course.id) navigate(`/course-workspace/${id}`) }} />
    </div>}
    {switcher.error && <p role="alert">{switcher.error} <Button variant="secondary" onClick={switcher.retry}>Retry course list</Button></p>}
    <Link className="workspace-back-link" to="/course-workspace?browse=1">Back to course directory</Link>
    <header className="workspace-course-hero panel">
      <div className="workspace-course-hero__main">
        <div className="workspace-course-hero__identity"><span className="course-code course-code--large">{course.code}</span><CourseStatusBadge status={course.status} /></div>
        <h1>{course.title}</h1><p>{course.description}</p>
        <dl className="workspace-course-hero__facts">
          <div><dt>Academic period</dt><dd><GraduationCap />{periodLabel(course)}</dd></div>
          <div><dt>Credit value</dt><dd><BookOpenText />{course.credits} credits</dd></div>
          <div><dt>Study requirement</dt><dd><Clock3 />{course.studyHours} hours</dd></div>
        </dl>
      </div>
      <div className="workspace-course-actions" aria-label="Course actions">
        {profile?.role === 'PROGRAM_COORDINATOR' && <button className="button secondary" type="button" onClick={() => setEditing(true)}><Edit3 />Edit course</button>}
        <Link className="button primary" to={reviewLink}><ScanText />Open extractor</Link>
      </div>
    </header>
    <nav className="workspace-tabs" aria-label="Course workspace sections" role="tablist">
      {tabs.map((item) => <button key={item.id} id={'course-tab-' + item.id} role="tab" aria-controls="course-tab-content"
        aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>
        {item.label}{item.count !== undefined && <span>{item.count}</span>}
      </button>)}
    </nav>
    <section id="course-tab-content" className="workspace-tab-panel panel" role="tabpanel" aria-labelledby={'course-tab-' + tab}>
      {tab === 'syllabus' && (course.syllabus ? <>
        <header className="workspace-section-header">
          <div><h2>Current syllabus</h2><p>Source for the current extraction and review.</p></div>
          <Link className="button secondary" to={reviewLink}>Preview or replace syllabus</Link>
        </header>
        <div className="workspace-document-card"><span className="file-icon"><FileText /></span><div>
          <strong>{course.syllabus.fileName}</strong><small>{course.syllabus.type} · Version {course.syllabus.version}</small>
          <small>Preview {course.syllabus.preparationStatus?.toLowerCase() ?? 'unavailable'}</small>
          <small>Extraction {course.latestExtraction?.status.toLowerCase() ?? 'has not started'}</small>
        </div></div>
      </> : <EmptyState compact icon={<FileText />} title="No syllabus uploaded" description="Choose a PDF or DOCX in the extractor."
        action={<Link className="button primary" to={reviewLink}>Upload syllabus</Link>} />)}
      {tab === 'confirmed' && (currentSet ? <>
        <header className="workspace-section-header"><div><h2>Confirmed CLOs</h2><p>Version {currentSet.versionNumber} · {currentSet.items.length} outcomes</p></div>
          <div className="workspace-section-actions"><ConfirmedExports setId={currentSet.id} className="button secondary" /><CancelConfirmation key={currentSet.id} course={course} /></div>
        </header>
        <ol className="workspace-outcomes">{currentSet.items.map((item, index) => <li key={index}><strong>{item.label || `CLO ${index + 1}`}</strong><p>{item.statement}</p></li>)}</ol>
      </> : <EmptyState compact icon={<FileText />} title="No confirmed outcomes for this syllabus" description="Confirm a review in the extractor." />)}
      {tab === 'drafts' && <header className="workspace-section-header">
        <div><h2>{course.draft ? 'Review draft' : 'No saved review draft'}</h2>
          <p>{course.draft ? `Revision ${course.draft.revision} · ${course.draft.outcomes.length} outcomes` : 'Open the extractor to review or add outcomes.'}</p>
        </div>
        <Link className="button secondary" to={reviewLink}>{course.draft ? 'Continue review' : 'Open extractor'}</Link>
      </header>}
      {tab === 'history' && <VersionHistory courseId={course.id} currentSyllabusId={course.syllabus?.id} />}
    </section>
    {editing && <Modal title="Edit Course Metadata" onClose={() => setEditing(false)}><CourseForm course={course} onCancel={() => setEditing(false)} onSave={save} /></Modal>}
  </section>
}

function VersionHistory({ courseId, currentSyllabusId }: { courseId: string; currentSyllabusId?: string }) {
  const load = useCallback((signal: AbortSignal) => api.courseHistory(courseId, signal), [courseId])
  const { data, error, retry } = useWorkspaceData(load)
  if (error) return <p role="alert">{error} <button type="button" onClick={retry}>Try again</button></p>
  if (!data) return <p role="status">Loading version history…</p>
  if (!data.length) return <EmptyState compact icon={<History />} title="No syllabus versions" description="History appears after the first syllabus upload." />
  return <>
    <header className="workspace-section-header"><div><h2>Version history</h2></div></header>
    <ul className="workspace-outcomes workspace-version-history">{data.map(({ syllabus, draft, extractionRuns, confirmedSets }) => <li key={syllabus.id}>
      <div><strong>Syllabus version {syllabus.version}{syllabus.id === currentSyllabusId && ' · Current'}</strong><p>{syllabus.fileName}</p>
        <p>Uploaded {historyDate.format(new Date(syllabus.uploadedAt))}{syllabus.uploadedBy && ` by ${syllabus.uploadedBy}`}</p>
        <SyllabusDownloads syllabus={syllabus} />
        {draft && <p>{confirmedSets[0]?.cancelledAt ? 'Reopened draft' : 'Review draft'} · Revision {draft.revision} · {draft.outcomes.length} outcomes · Saved {historyDate.format(new Date(draft.savedAt))}{draft.updatedByName && ` by ${draft.updatedByName}`}</p>}
        {extractionRuns.map((run) => <p key={run.id}>Extraction {run.status.toLowerCase()} · {historyDate.format(new Date(run.createdAt))}{run.requestedByName && ` · ${run.requestedByName}`}</p>)}
        {confirmedSets.map((set) => <HistoryDisclosure key={set.id} setId={set.id}>
          <summary>Confirmed version {set.versionNumber} · {set.confirmedCloCount} outcomes{' '}
            <CourseStatusBadge status={set.cancelledAt ? 'AWAITING_REVIEW' : set.isActive ? 'CONFIRMED' : 'NO_SYLLABUS'}
              label={set.cancelledAt ? 'Cancelled' : set.isActive ? 'Current' : 'Previous'} />
          </summary>
          <p>Confirmed {historyDate.format(new Date(set.confirmedAt))}{set.confirmedByName && ` by ${set.confirmedByName}`}</p>
          {set.cancelledAt && <p>Cancelled {historyDate.format(new Date(set.cancelledAt))}{set.cancelledByName && ` by ${set.cancelledByName}`}</p>}
        </HistoryDisclosure>)}
      </div>
    </li>)}</ul>
  </>
}

const historyDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Phnom_Penh',
})

function HistoryDisclosure({ setId, children }: { setId: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <details onToggle={(event) => setOpen(event.currentTarget.open)}>
    {children}
    {open && <HistoricalCloSet setId={setId} />}
  </details>
}

function HistoricalCloSet({ setId }: { setId: string }) {
  const load = useCallback((signal: AbortSignal) => api.confirmedSet(setId, signal), [setId])
  const { data, error, retry } = useWorkspaceData(load)
  if (error) return <p role="alert">{error} <Button variant="secondary" onClick={retry}>Retry outcomes</Button></p>
  if (!data) return <p role="status">Loading confirmed outcomes…</p>
  return <>
    <ol className="workspace-outcomes">{data.items.map((item, index) => <li key={index}>
      <strong>{item.label || `CLO ${index + 1}`}</strong>
      <p>{item.statement}</p>
      {item.sourcePage !== null && <small>Page {item.sourcePage}</small>}
    </li>)}</ol>
    <ConfirmedExports setId={setId} className="button secondary" />
  </>
}

function SyllabusDownloads({ syllabus }: { syllabus: Syllabus }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function download(variant: 'original' | 'preview') {
    if (pending) return
    setPending(true)
    setError('')
    try {
      const file = await api.syllabusFile(syllabus.id, variant)
      downloadFile(file.blob, file.filename ?? (variant === 'original' ? syllabus.fileName : `syllabus-v${syllabus.version}-preview.pdf`))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not download the syllabus.')
    } finally {
      setPending(false)
    }
  }
  return <>
    <div className="workspace-section-actions">
      <Button variant="secondary" disabled={pending} onClick={() => void download('original')}>Download original</Button>
      {syllabus.preparationStatus === 'READY'
        ? <Button variant="secondary" disabled={pending} onClick={() => void download('preview')}>Download PDF preview</Button>
        : <span>{syllabus.preparationStatus === 'PENDING' ? 'PDF preview is being prepared.' : 'PDF preview unavailable.'}</span>}
    </div>
    {error && <p role="alert">{error}</p>}
  </>
}
