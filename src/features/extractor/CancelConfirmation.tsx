import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Modal } from '../../components/ui'
import { useApp } from '../../context/AppContext'
import { api } from '../../services/api'
import { WorkspaceError } from '../../services/workspaceService'
import type { Course } from '../../types/domain'
import { featureBackState } from '../../utils/featureNavigation'
import { extractorPath } from './navigation'

export default function CancelConfirmation({ course }: { course: Course }) {
  const { invalidate } = useApp()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const submitting = useRef(false)
  const set = course.latestConfirmedSet
  const revision = course.reviewRevision
  if (!set || set.syllabusId !== course.syllabus?.id || set.cancelledAt || set.isActive === false || course.draft || revision === undefined) return null

  function close() {
    if (!submitting.current) setOpen(false)
  }

  async function cancel(setId: string, expectedRevision: number) {
    if (submitting.current) return
    submitting.current = true
    setPending(true)
    setError('')
    try {
      await api.cancelConfirmation(setId, expectedRevision)
      invalidate()
      navigate(extractorPath(course.id), { state: { ...featureBackState('/extractor'), confirmationReopened: true } })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not cancel the confirmation.')
      setConflict(failure instanceof WorkspaceError && failure.status === 409)
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return <>
    <Button variant="danger" onClick={() => { setError(''); setConflict(false); setOpen(true) }}>Cancel confirmation</Button>
    {open && <Modal title="Cancel CLO confirmation?" onClose={close}>
      <div className="form-grid">
        <p>The confirmed CLOs will reopen as an editable draft. The original confirmation will remain in course history, and you can continue reviewing without extracting the syllabus again.</p>
        {error && <p role="alert" className="form-error">{error}</p>}
        {conflict && <p>Refresh the course before deciding whether to continue. If there is a saved draft, resolve it in the extractor first.</p>}
        <div className="modal-actions">
          <Button variant="secondary" onClick={close} disabled={pending} autoFocus>Keep confirmed</Button>
          {conflict
            ? <Button variant="secondary" onClick={() => { setOpen(false); invalidate() }}>Refresh course</Button>
            : <Button variant="danger" disabled={pending} onClick={() => void cancel(set.id, revision)}>
                {pending ? 'Cancelling…' : 'Cancel confirmation'}
              </Button>}
        </div>
      </div>
    </Modal>}
  </>
}
