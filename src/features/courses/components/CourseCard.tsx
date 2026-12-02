import { BookOpenText, Clock3, ListChecks } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import type { CourseSummary } from '../../../types/domain'
import { courseDetailPath, periodLabel } from '../../../utils/courses'
import type { CourseSection } from '../../../utils/courses'
import { featureBackState } from '../../../utils/featureNavigation'
import '../courses.css'
import CourseStatusBadge from './CourseStatusBadge'

type CourseCardProps = {
  course: CourseSummary
  section: CourseSection
  actions?: ReactNode
}

export default function CourseCard({ course, section, actions }: CourseCardProps) {
  const { pathname } = useLocation()
  const workspace = section === '/course-workspace'
  const syllabusMessage = course.status === 'NO_SYLLABUS' ? 'No syllabus uploaded'
    : course.hasUploadedSyllabus === false ? 'Manual CLO entry'
    : course.preparationStatus === 'PENDING' ? 'Preparing syllabus preview'
    : course.preparationStatus === 'FAILED' ? 'Syllabus preparation failed' : 'Syllabus available'
  return (
    <article className="workspace-course-card" data-status={course.status}>
      <header>
        <span className="course-code">{course.code}</span>
        <div className="workspace-course-card__tools">
          <CourseStatusBadge status={course.status} />
          {actions}
        </div>
      </header>
      <div className="workspace-course-card__title">
        <h2>{course.title}</h2>
        <p>{periodLabel(course)}</p>
      </div>
      <dl className="course-fact-grid">
        <div><dt><BookOpenText />Credits</dt><dd>{course.credits}</dd></div>
        <div><dt><Clock3 />Study hours</dt><dd>{course.studyHours}</dd></div>
        <div><dt><ListChecks />Confirmed CLOs</dt><dd>{course.confirmedCloCount}</dd></div>
      </dl>
      <footer>
        <span>{syllabusMessage}</span>
        <Link to={courseDetailPath(section, course.id)} state={featureBackState(section, pathname)}
          aria-label={`Open ${course.code} ${workspace ? 'workspace' : 'details'}`}>{workspace ? 'Open workspace' : 'View details'}</Link>
      </footer>
    </article>
  )
}
