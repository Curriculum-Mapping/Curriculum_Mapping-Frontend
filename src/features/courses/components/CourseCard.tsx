import { BookOpenText, Clock3, ListChecks } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import type { CourseSummary } from '../../../types/domain'
import { periodLabel } from '../../../utils/courses'
import { featureBackState } from '../../../utils/featureNavigation'
import '../courses.css'
import CourseStatusBadge from './CourseStatusBadge'

export default function CourseCard({ course }: { course: CourseSummary }) {
  const { pathname } = useLocation()
  return (
    <article className="workspace-course-card" data-status={course.status}>
      <header>
        <span className="course-code">{course.code}</span>
        <CourseStatusBadge status={course.status} />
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
        <span>{course.status === 'NO_SYLLABUS' ? 'No syllabus uploaded' : course.preparationStatus === 'PENDING' ? 'Preparing syllabus preview' : course.preparationStatus === 'FAILED' ? 'Syllabus preparation failed' : 'Syllabus available'}</span>
        <Link to={`/course-workspace/${course.id}`} state={featureBackState('/course-workspace', pathname)}
          aria-label={`Open ${course.code} workspace`}>Open workspace</Link>
      </footer>
    </article>
  )
}
