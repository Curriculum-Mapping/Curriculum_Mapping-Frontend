import type { CourseStatus } from '../../../types/domain'
import { statusLabels } from '../../../utils/courses'

export default function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return <span className="course-status" data-status={status}><i aria-hidden="true" />{statusLabels[status]}</span>
}
