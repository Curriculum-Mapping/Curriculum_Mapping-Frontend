import { BookOpenText, Clock3, ListChecks } from 'lucide-react'
import { Link } from 'react-router'
import type { Course } from '../../../types/domain'
import { confirmedCloCount, periodLabel } from '../../../utils/courses'
import '../courses.css'
import CourseStatusBadge from './CourseStatusBadge'

export default function CourseCard({ course }: { course: Course }) {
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
        <div><dt><ListChecks />Confirmed CLOs</dt><dd>{confirmedCloCount(course)}</dd></div>
      </dl>
      <footer>
        <span>{course.syllabus ? `Syllabus version ${course.syllabus.version}` : 'No syllabus uploaded'}</span>
        <Link to={`/course-workspace/${course.id}`} aria-label={`Open ${course.code} workspace`}>Open workspace</Link>
      </footer>
    </article>
  )
}
