import { BookOpenText, Clock3, Edit3, FileText, GraduationCap, History, ScanText } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router'
import { EmptyState, Modal } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import { api } from '../../../services/api'
import { useWorkspaceData } from '../../../services/useWorkspaceData'
import type { Course, CourseInput } from '../../../types/domain'
import { periodLabel } from '../../../utils/courses'
import ConfirmedExports from '../../extractor/ConfirmedExports'
import { extractorPath } from '../../extractor/navigation'
import CourseForm from '../components/CourseForm'
import CourseStatusBadge from '../components/CourseStatusBadge'
import '../courses.css'

type Tab = 'syllabus' | 'confirmed' | 'drafts' | 'history'

export default function CourseDetailPage() {
  const { courseId = '' } = useParams()
  const load = useCallback(() => api.courseDetail(courseId), [courseId])
  const { data, error, retry } = useWorkspaceData(load)
  if (error) return <EmptyState icon={<FileText />} title="Course unavailable" description={error}
    action={<><button className="button secondary" type="button" onClick={retry}>Try again</button><Link className="button primary" to="/course-workspace">Return to directory</Link></>} />
  if (!data) return <p role="status">Loading course workspace…</p>
  return <CourseDetail key={courseId} course={data} />
}

function CourseDetail({ course }: { course: Course }) {
  const { profile, invalidate } = useApp()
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
    <Link className="workspace-back-link" to="/course-workspace">Back to course directory</Link>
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
        </div></div>
      </> : <EmptyState compact icon={<FileText />} title="No syllabus uploaded" description="Choose a PDF or DOCX in the extractor."
        action={<Link className="button primary" to={reviewLink}>Upload syllabus</Link>} />)}
      {tab === 'confirmed' && (currentSet ? <>
        <header className="workspace-section-header"><div><h2>Confirmed CLOs</h2><p>Version {currentSet.versionNumber} · {currentSet.items.length} outcomes</p></div>
          <div className="workspace-section-actions"><ConfirmedExports setId={currentSet.id} className="button secondary" /></div>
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
  const load = useCallback(() => api.courseHistory(courseId), [courseId])
  const { data, error, retry } = useWorkspaceData(load)
  if (error) return <p role="alert">{error} <button type="button" onClick={retry}>Try again</button></p>
  if (!data) return <p role="status">Loading version history…</p>
  if (!data.length) return <EmptyState compact icon={<History />} title="No syllabus versions" description="History appears after the first syllabus upload." />
  return <>
    <header className="workspace-section-header"><div><h2>Version history</h2></div></header>
    <ul className="workspace-outcomes workspace-version-history">{data.map(({ syllabus, draft, extractionRuns, confirmedSets }) => <li key={syllabus.id}>
      <div><strong>Syllabus version {syllabus.version}{syllabus.id === currentSyllabusId && ' · Current'}</strong><p>{syllabus.fileName}</p>
        <p>{extractionRuns.length} extraction runs{draft && ` · Draft revision ${draft.revision}`}</p>
        {extractionRuns.length > 0 && <p>{extractionRuns.map(({ status }) => status.toLowerCase()).join(' · ')}</p>}
        {confirmedSets.map((set) => <div className="workspace-section-actions" key={set.id}>
          <span>Confirmed version {set.versionNumber} · {set.confirmedCloCount} outcomes</span>
          <ConfirmedExports setId={set.id} className="button secondary" />
        </div>)}
      </div>
    </li>)}</ul>
  </>
}
