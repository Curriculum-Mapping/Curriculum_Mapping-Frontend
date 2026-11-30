import { ArrowRight, BookOpen, Clock3 } from 'lucide-react'
import { Link } from 'react-router'
import type { Course } from '../../types/domain'
import { periodLabel, statusLabels } from '../../utils/courses'

export default function CourseCard({ course }: { course: Course }) {
  return <article className="course-card">
    <div className="card-top"><span className="code-badge">{course.code}</span><span className={`status-badge status-${course.status.toLowerCase()}`}>{statusLabels[course.status]}</span></div>
    <h3>{course.title}</h3><p className="course-period">{periodLabel(course)}</p>
    <div className="course-facts"><span><BookOpen size={13}/>{course.credits} credits</span><span><Clock3 size={13}/>{course.studyHours} hours</span></div>
    <footer><span>{course.confirmedOutcomes.length} confirmed CLOs</span><Link to={`/course-workspace/${course.id}`}>Workspace <ArrowRight size={13}/></Link></footer>
  </article>
}
