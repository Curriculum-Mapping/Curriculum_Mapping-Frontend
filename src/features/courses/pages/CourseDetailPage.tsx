import { BookOpenText, Clock3, FileText, GraduationCap, ScanText } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { BackButton, Button, EmptyState, Modal } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import { api, listAllCourses } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import type { Course, CourseInput } from '../../../types/domain'
import { courseDetailPath, periodLabel } from '../../../utils/courses'
import type { CourseSection } from '../../../utils/courses'
import { featureBackState } from '../../../utils/featureNavigation'
import CancelConfirmation from '../../extractor/CancelConfirmation'
import { CoursePicker } from '../../extractor/controls'
import ConfirmedExports from '../../extractor/ConfirmedExports'
import { extractorPath } from '../../extractor/navigation'
import CourseCardMenu from '../components/CourseCardMenu'
import CourseForm from '../components/CourseForm'
import CourseHistory from '../components/CourseHistory'
import CourseStatusBadge from '../components/CourseStatusBadge'
import DeleteCourseDialog from '../components/DeleteCourseDialog'
import { OutcomeList } from '../components/CourseVersionPreviews'
import '../courses.css'

type Tab = 'syllabus' | 'confirmed' | 'drafts' | 'history'

export default function CourseDetailPage({ section }: { section: CourseSection }) {
  const { courseId = '' } = useParams()
  const load = useCallback((signal: AbortSignal) => api.courseDetail(courseId, signal), [courseId])
  const { data, error, retry } = useWorkspaceData(load)
  return <section className="course-detail-page">
    <BackButton feature={section} />
    {error ? <EmptyState icon={<FileText />} title="Course unavailable" description={error}
      action={<Button variant="secondary" onClick={retry}>Try again</Button>} />
      : data ? <CourseDetail key={courseId} course={data} section={section} /> : <p role="status">Loading course details…</p>}
  </section>
}

function CourseDetail({ course, section }: { course: Course; section: CourseSection }) {
  const { profile, invalidate } = useApp()
  const navigate = useNavigate()
  const loadCourses = useCallback((signal: AbortSignal) => listAllCourses({}, signal), [])
  const switcher = useWorkspaceData(loadCourses)
  const [selectedTab, setTab] = useState<Tab>('syllabus')
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const coordinator = profile?.role === 'PROGRAM_COORDINATOR'
  const tab = coordinator ? 'history' : selectedTab
  const currentSet = course.latestConfirmedSet
  const reviewLink = extractorPath(course.id)
  const tabs: Array<{ id: Tab; label: string; count?: number }> = coordinator ? [{ id: 'history', label: 'History' }] : [
    { id: 'syllabus', label: 'Current syllabus' },
    { id: 'confirmed', label: 'Confirmed CLOs', count: currentSet?.items.length ?? 0 },
    { id: 'drafts', label: 'Review draft', count: course.draft?.outcomes.length ?? 0 },
    { id: 'history', label: 'History' },
  ]

  async function save({ code, title, credits, studyHours, description, specializationIds }: CourseInput) {
    await api.updateCourse(course.id, { code, title, credits, studyHours, description, specializationIds })
    setEditing(false)
    invalidate()
  }

  return <>
    {switcher.data && switcher.data.length > 1 && <div className="extractor-course-bar">
      <CoursePicker courses={switcher.data} selected={course} disabled={false}
        onSelect={(id) => { if (id !== course.id) navigate(courseDetailPath(section, id), { state: featureBackState(section) }) }} />
    </div>}
    {switcher.error && <p role="alert">{switcher.error} <Button variant="secondary" onClick={switcher.retry}>Retry course list</Button></p>}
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
        <Link className="button primary" to={reviewLink}><ScanText />Open extractor</Link>
        {coordinator && <CourseCardMenu code={course.code} onEdit={() => setEditing(true)} onDelete={() => setDeleting(true)} />}
      </div>
    </header>
    <nav className="workspace-tabs" aria-label="Course details sections" role="tablist">
      {tabs.map((item) => <button key={item.id} id={'course-tab-' + item.id} role="tab" aria-controls="course-tab-content"
        aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>
        {item.label}{item.count !== undefined && <span>{item.count}</span>}
      </button>)}
    </nav>
    <section id="course-tab-content" className="workspace-tab-panel panel" role="tabpanel" aria-labelledby={'course-tab-' + tab}>
      {tab === 'syllabus' && (course.syllabus && course.syllabus.type !== 'MANUAL' ? <>
        <header className="workspace-section-header">
          <div><h2>Current syllabus</h2><p>Source for the current extraction and review.</p></div>
          <Link className="button secondary" to={reviewLink}>Preview or replace syllabus</Link>
        </header>
        <div className="workspace-document-card"><span className="file-icon"><FileText /></span><div>
          <strong>{course.syllabus.fileName}</strong><small>{course.syllabus.type} · Version {course.syllabus.version}</small>
          <small>Preview {course.syllabus.preparationStatus?.toLowerCase() ?? 'unavailable'}</small>
          <small>Extraction {course.latestExtraction?.status.toLowerCase() ?? 'has not started'}</small>
        </div></div>
      </> : <EmptyState compact icon={<FileText />} title="No syllabus uploaded"
        description={course.syllabus?.type === 'MANUAL' ? 'The course has a manual CLO review.' : 'Upload a syllabus or enter CLOs in Extractor.'}
        action={<Link className="button primary" to={reviewLink}>Open Extractor</Link>} />)}
      {tab === 'confirmed' && (currentSet ? <>
        <header className="workspace-section-header"><div><h2>Confirmed CLOs</h2><p>Version {currentSet.versionNumber} · {currentSet.items.length} outcomes</p></div>
          <div className="workspace-section-actions"><ConfirmedExports setId={currentSet.id} className="button secondary" /><CancelConfirmation key={currentSet.id} course={course} /></div>
        </header>
        <OutcomeList items={currentSet.items} />
      </> : <EmptyState compact icon={<FileText />} title="No outcomes confirmed by you"
        description="Confirm a review in the extractor." />)}
      {tab === 'drafts' && <header className="workspace-section-header">
        <div><h2>{course.draft ? 'Review draft' : 'No saved review draft'}</h2>
          <p>{course.draft ? `Revision ${course.draft.revision} · ${course.draft.outcomes.length} outcomes` : 'Open the extractor to review or add outcomes.'}</p>
        </div>
        <Link className="button secondary" to={reviewLink}>{course.draft ? 'Continue review' : 'Open extractor'}</Link>
      </header>}
      {tab === 'history' && <CourseHistory courseId={course.id} currentSyllabusId={course.syllabus?.id}
        coordinator={coordinator} teaching={course.teachingLecturers} />}
    </section>
    {editing && <Modal title="Edit Course Metadata" onClose={() => setEditing(false)}><CourseForm course={course} onCancel={() => setEditing(false)} onSave={save} /></Modal>}
    {deleting && <DeleteCourseDialog course={course} onCancel={() => setDeleting(false)}
      onDeleted={() => { invalidate(); navigate('/course-overview', { replace: true }) }} />}
  </>
}
