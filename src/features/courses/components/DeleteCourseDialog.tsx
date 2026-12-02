import { useState } from 'react'
import { Button, Modal } from '../../../components/ui'
import { api } from '../../../services/api'
import type { CourseSummary } from '../../../types/domain'
import { periodLabel } from '../../../utils/courses'

export default function DeleteCourseDialog({ course, onCancel, onDeleted }: {
  course: Pick<CourseSummary, 'id' | 'code' | 'title' | 'period'>
  onCancel: () => void
  onDeleted: () => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const close = () => { if (!pending) onCancel() }

  async function remove() {
    if (pending) return
    setPending(true)
    setError('')
    try {
      await api.deleteCourse(course.id)
      onDeleted()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not delete the course.')
    } finally {
      setPending(false)
    }
  }

  return <Modal title="Delete course?" onClose={close}>
    <div className="form-grid">
      <div><strong>{course.code} · {course.title}</strong><p>{periodLabel(course)}</p></div>
      <p>This permanently deletes the course, its syllabi, CLOs, and mapping records. This action cannot be undone.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="modal-actions">
        <Button variant="secondary" disabled={pending} autoFocus onClick={close}>Cancel</Button>
        <Button variant="danger" disabled={pending} onClick={() => void remove()}>{pending ? 'Deleting…' : 'Delete course'}</Button>
      </footer>
    </div>
  </Modal>
}
