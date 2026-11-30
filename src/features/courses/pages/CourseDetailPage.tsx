import { AlertTriangle, BadgeCheck, BookOpenText, Clock3, Download, Edit3, FileText, GraduationCap, History, Plus, ScanText, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { EmptyState, Modal } from '../../../components/ui'
import { useApp } from '../../../context/AppContext'
import type { Course, CourseInput } from '../../../types/domain'
import { accessibleCourses, periodLabel } from '../../../utils/courses'
import CloEditor from '../components/CloEditor'
import CourseForm from '../components/CourseForm'
import CourseStatusBadge from '../components/CourseStatusBadge'
import '../courses.css'

type Tab = 'syllabus' | 'confirmed' | 'drafts' | 'history'
type EditorSource = 'draft' | 'confirmed' | null

export default function CourseDetailPage() {
  const { courseId } = useParams()
  const location = useLocation()
  const { profile, courses, updateCourse, recordExport, saveDraft, confirm, approveFinalClos, deleteSyllabus } = useApp()
  const [tab, setTab] = useState<Tab>((location.state?.tab as Tab) ?? 'syllabus')
  const [editingMetadata, setEditingMetadata] = useState(false)
  const [editorSource, setEditorSource] = useState<EditorSource>(null)
  const [confirmItems, setConfirmItems] = useState<string[] | null>(null)
  const [confirmPending, setConfirmPending] = useState(false)
  const [approvalPending, setApprovalPending] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePending, setDeletePending] = useState(false)
  const [actionError, setActionError] = useState('')
  if (!profile) return null

  const course = accessibleCourses(profile, courses).find((item) => item.id === courseId)
  if (!course) {
    return <EmptyState icon={<FileText />} title="Course unavailable" description="This course is not available for your role or selected offerings." action={<Link className="button primary" to="/course-workspace">Return to course directory</Link>} />
  }
  const currentCourse = course

  async function saveMetadata(input: CourseInput) {
    await updateCourse(currentCourse.id, input)
    setEditingMetadata(false)
  }

  async function saveCloDraft(items: string[]) {
    await saveDraft(currentCourse.id, items)
    setEditorSource(null)
    setTab('drafts')
  }

  async function confirmLatest() {
    if (!confirmItems) return
    setConfirmPending(true)
    setActionError('')
    try {
      await confirm(currentCourse.id, confirmItems)
      setConfirmItems(null)
      setEditorSource(null)
      setTab('confirmed')
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : 'Unable to confirm these CLOs.')
    } finally {
      setConfirmPending(false)
    }
  }

  async function removeSyllabus() {
    setDeletePending(true)
    setActionError('')
    try {
      await deleteSyllabus(currentCourse.id)
      setDeleteOpen(false)
      setEditorSource(null)
      setTab('syllabus')
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : 'Unable to remove the uploaded syllabus.')
    } finally {
      setDeletePending(false)
    }
  }

  async function approveFinal() {
    setApprovalPending(true)
    setActionError('')
    try {
      await approveFinalClos(currentCourse.id)
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : 'Unable to confirm the final CLOs.')
    } finally {
      setApprovalPending(false)
    }
  }

  async function download(format: 'CSV' | 'JSON') {
    const data = format === 'JSON'
      ? JSON.stringify({ course: currentCourse.code, period: currentCourse.period, outcomes: currentCourse.confirmedOutcomes }, null, 2)
      : ['Identifier,Outcome,Course', ...currentCourse.confirmedOutcomes.map((outcome, index) => `CLO ${index + 1},"${outcome.replaceAll('"', '""')}",${currentCourse.code}`)].join('\n')
    const blob = new Blob([data], { type: format === 'JSON' ? 'application/json' : 'text/csv' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${currentCourse.code}_${currentCourse.period.academicYear}_CLOs.${format.toLowerCase()}`
    anchor.click()
    URL.revokeObjectURL(url)
    await recordExport(currentCourse.id, format)
  }

  const tabs: Array<{ id: Tab; label: string; count?: number }> = [
    { id: 'syllabus', label: 'Current syllabus' },
    { id: 'confirmed', label: 'Confirmed CLOs', count: course.confirmedOutcomes.length },
    { id: 'drafts', label: 'Review drafts', count: course.draft ? 1 : 0 },
    { id: 'history', label: 'History' },
  ]

  return (
    <section className="course-detail-page">
      <Link className="workspace-back-link" to="/course-workspace">Back to course directory</Link>

      <header className="workspace-course-hero panel">
        <div className="workspace-course-hero__main">
          <div className="workspace-course-hero__identity"><span className="course-code course-code--large">{course.code}</span><CourseStatusBadge status={course.status} /></div>
          <h1>{course.title}</h1><p>{course.description}</p>
          <dl className="workspace-course-hero__facts"><div><dt>Academic period</dt><dd><GraduationCap />{periodLabel(course)}</dd></div><div><dt>Credit value</dt><dd><BookOpenText />{course.credits} credits</dd></div><div><dt>Study requirement</dt><dd><Clock3 />{course.studyHours} hours</dd></div></dl>
        </div>
        <div className="workspace-course-actions" aria-label="Course actions">
          {course.confirmedOutcomes.length > 0 && <><button className="button secondary" onClick={() => download('CSV')}><Download />Export CSV</button><button className="button secondary" onClick={() => download('JSON')}><Download />Export JSON</button></>}
          {profile.role === 'PROGRAM_COORDINATOR' && <button className="button secondary" onClick={() => setEditingMetadata(true)}><Edit3 />Edit course</button>}
          <Link className="button primary" to={`/extractor?courseId=${course.id}`}><ScanText />Open extractor</Link>
        </div>
      </header>

      <nav className="workspace-tabs" aria-label="Course workspace sections" role="tablist">
        {tabs.map((item) => <button key={item.id} role="tab" aria-selected={tab === item.id} disabled={Boolean(editorSource) && tab !== item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>{item.label}{item.count !== undefined && <span>{item.count}</span>}</button>)}
      </nav>

      {actionError && <p className="workspace-action-error" role="alert">{actionError}</p>}

      <div className="workspace-detail-grid">
        <aside className="course-overview-panel panel">
          <header><span><BookOpenText /></span><div><h2>Course overview</h2><p>Reference information</p></div></header>
          <dl><div><dt>Course code</dt><dd>{course.code}</dd></div><div><dt>Academic year</dt><dd>{course.period.academicYear}</dd></div><div><dt>Study year</dt><dd>Year {course.period.studyYear}</dd></div><div><dt>Term</dt><dd>Term {course.period.term}</dd></div><div><dt>Syllabus</dt><dd>{course.syllabus ? `Version ${course.syllabus.version}` : 'Not uploaded'}</dd></div><div><dt>Confirmed CLOs</dt><dd>{course.confirmedOutcomes.length}</dd></div></dl>
        </aside>

        <section className="workspace-tab-panel panel" role="tabpanel">
          {tab === 'syllabus' && <Syllabus course={course} onDelete={() => setDeleteOpen(true)} />}
          {tab === 'confirmed' && (editorSource === 'confirmed'
            ? <CloEditor title="Edit confirmed CLOs" description="Your edits create a new revision. The previously confirmed version remains in history." initialItems={course.confirmedOutcomes} onCancel={() => setEditorSource(null)} onSave={saveCloDraft} onConfirm={setConfirmItems} />
            : <ConfirmedSection course={course} lecturerId={profile.role === 'LECTURER' ? profile.id : undefined} approvalPending={approvalPending} onApprove={() => void approveFinal()} onEdit={() => setEditorSource('confirmed')} />)}
          {tab === 'drafts' && (editorSource === 'draft'
            ? <CloEditor title="Edit extracted CLOs" description="Review, add, remove, and reorder the latest extracted learning outcomes." initialItems={course.draft?.outcomes ?? []} onCancel={() => setEditorSource(null)} onSave={saveCloDraft} onConfirm={setConfirmItems} />
            : <DraftSection course={course} onEdit={() => setEditorSource('draft')} onConfirm={setConfirmItems} />)}
          {tab === 'history' && <Empty icon={<History />} title="Version history" text={course.syllabus ? `Syllabus version ${course.syllabus.version} is the current source. Earlier versions remain associated with this course.` : 'History will appear after the first syllabus upload.'} />}
        </section>
      </div>

      {editingMetadata && <Modal title="Edit Course Metadata" onClose={() => setEditingMetadata(false)}><CourseForm course={course} onCancel={() => setEditingMetadata(false)} onSave={saveMetadata} /></Modal>}

      {confirmItems && <Modal title="Confirm latest CLOs" onClose={() => !confirmPending && setConfirmItems(null)}><div className="workspace-confirm-dialog"><span className="workspace-confirm-dialog__icon success"><BadgeCheck /></span><h3>Create a new confirmed version?</h3><p>You are confirming {confirmItems.length} learning outcomes. The confirmed set becomes read-only; later edits create another revision.</p>{actionError && <p className="form-error" role="alert">{actionError}</p>}<footer><button className="button secondary" onClick={() => setConfirmItems(null)} disabled={confirmPending}>Cancel</button><button className="button success" onClick={() => void confirmLatest()} disabled={confirmPending}><BadgeCheck />{confirmPending ? 'Confirming…' : 'Confirm CLOs'}</button></footer></div></Modal>}

      {deleteOpen && <Modal title="Remove current syllabus" onClose={() => !deletePending && setDeleteOpen(false)}><div className="workspace-confirm-dialog"><span className="workspace-confirm-dialog__icon danger"><AlertTriangle /></span><h3>Remove the uploaded PDF?</h3><p>The current syllabus and its editable draft will be removed from this workspace. Previously confirmed CLO records remain available.</p><div className="workspace-file-to-delete"><FileText /><span><strong>{course.syllabus?.fileName}</strong><small>Current syllabus version {course.syllabus?.version}</small></span></div>{actionError && <p className="form-error" role="alert">{actionError}</p>}<footer><button className="button secondary" onClick={() => setDeleteOpen(false)} disabled={deletePending}>Cancel</button><button className="button danger-button" onClick={() => void removeSyllabus()} disabled={deletePending}><Trash2 />{deletePending ? 'Removing…' : 'Remove PDF'}</button></footer></div></Modal>}
    </section>
  )
}

function Syllabus({ course, onDelete }: { course: Course; onDelete: () => void }) {
  if (!course.syllabus) return <EmptyState compact icon={<FileText />} title="No syllabus uploaded" description="Upload a PDF or DOCX in the extractor to begin CLO review." action={<Link className="button primary" to={`/extractor?courseId=${course.id}`}><Upload />Upload syllabus</Link>} />
  return <><header className="workspace-section-header"><div><span className="section-kicker success">Current document</span><h2>Active syllabus</h2><p>The source document used for CLO extraction and review.</p></div><div className="workspace-section-actions"><Link className="button secondary" to={`/extractor?courseId=${course.id}`}><Upload />Replace PDF</Link><button type="button" className="button secondary danger" onClick={onDelete}><Trash2 />Remove PDF</button></div></header><div className="workspace-document-card"><span className="file-icon"><FileText /></span><div><strong>{course.syllabus.fileName}</strong><small>Uploaded by {course.syllabus.uploadedBy} · {new Date(course.syllabus.uploadedAt).toLocaleDateString()}</small></div><span>{course.syllabus.type} · v{course.syllabus.version}</span></div>{course.confirmedOutcomes.length > 0 && <section className="workspace-outcome-preview"><header><h3>Confirmed outcome preview</h3><span>{course.confirmedOutcomes.length} outcomes</span></header><Outcomes outcomes={course.confirmedOutcomes} empty="" /></section>}</>
}

function ConfirmedSection({ course, lecturerId, approvalPending, onApprove, onEdit }: { course: Course; lecturerId?: string; approvalPending: boolean; onApprove: () => void; onEdit: () => void }) {
  if (!course.confirmedOutcomes.length) return <Empty icon={<BadgeCheck />} title="No confirmed CLOs" text="Confirm the latest review draft to create the first immutable CLO version." />
  const approved = lecturerId ? course.lecturers?.find((lecturer) => lecturer.id === lecturerId)?.confirmationStatus === 'CONFIRMED' : false
  return <><header className="workspace-section-header"><div><span className="section-kicker success">Confirmed record</span><h2>Latest confirmed CLOs</h2><p>{course.confirmedBy ? `Confirmed by ${course.confirmedBy}` : 'The latest approved learning outcomes for this course.'}</p></div><div className="workspace-section-actions">{lecturerId && (approved ? <span className="clo-approval-status"><BadgeCheck />Final CLOs confirmed</span> : <button type="button" className="button success" onClick={onApprove} disabled={approvalPending}><BadgeCheck />{approvalPending ? 'Confirming...' : 'Confirm final CLOs'}</button>)}<button type="button" className="button secondary" onClick={onEdit}><Edit3 />Edit confirmed CLOs</button></div></header><div className="workspace-version-note"><History /><p><strong>Version-safe editing</strong><span>Editing starts a new revision and does not overwrite this confirmed record.</span></p></div><Outcomes outcomes={course.confirmedOutcomes} empty="" /></>
}

function DraftSection({ course, onEdit, onConfirm }: { course: Course; onEdit: () => void; onConfirm: (items: string[]) => void }) {
  if (!course.draft) return <EmptyState compact icon={<FileText />} title="No review draft" description={course.syllabus ? 'Create a draft to add and review CLOs in this workspace.' : 'Upload a syllabus before creating a CLO draft.'} action={course.syllabus ? <button type="button" className="button primary" onClick={onEdit}><Plus />Create CLO draft</button> : <Link className="button primary" to={`/extractor?courseId=${course.id}`}><Upload />Upload syllabus</Link>} />
  return <><header className="workspace-section-header"><div><span className="section-kicker warning">Work in progress</span><h2>Latest extracted CLOs</h2><p>Revision {course.draft.revision} · Syllabus v{course.draft.syllabusVersion} · {new Date(course.draft.savedAt).toLocaleString()}</p></div><div className="workspace-section-actions"><button type="button" className="button secondary" onClick={onEdit}><Edit3 />Edit CLOs</button><button type="button" className="button success" onClick={() => onConfirm(course.draft!.outcomes)}><BadgeCheck />Confirm latest CLOs</button></div></header><Outcomes outcomes={course.draft.outcomes} empty="" /></>
}

function Outcomes({ outcomes, empty }: { outcomes: string[]; empty: string }) {
  return outcomes.length ? <ol className="workspace-outcomes">{outcomes.map((outcome, index) => <li key={`${outcome}-${index}`}><span>CLO {index + 1}</span><p>{outcome}</p></li>)}</ol> : <Empty icon={<FileText />} title="Nothing here yet" text={empty} />
}

function Empty({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return <EmptyState compact icon={icon} title={title} description={text} />
}
