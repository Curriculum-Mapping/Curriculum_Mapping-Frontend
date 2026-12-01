import type { CourseStatus } from '../../../types/domain'
import { statusLabels } from '../../../utils/courses'

export default function CourseStatusBadge({ status, label = statusLabels[status] }: { status: CourseStatus; label?: string }) {
  return <span className="course-status" data-status={status}><i aria-hidden="true" />{label}</span>
}
