import { GraduationCap } from 'lucide-react'
import type { ReactNode } from 'react'
import type { CourseSummary } from '../../../types/domain'
import type { CourseSection } from '../../../utils/courses'
import '../courses.css'
import CourseCard from './CourseCard'

export default function CourseYearGroups({ courses, section, actions }: {
  courses: CourseSummary[]; section: CourseSection; actions?: (course: CourseSummary) => ReactNode
}) {
  const grouped = courses.reduce<Map<number, CourseSummary[]>>((result, course) => {
    const items = result.get(course.period.studyYear) ?? []
    result.set(course.period.studyYear, [...items, course])
    return result
  }, new Map())
  const groups = [...grouped.entries()]
    .map(([year, items]) => ({ year, courses: items }))
    .sort((a, b) => a.year - b.year)

  return (
    <div className="course-year-groups">
      {groups.map((group) => (
        <section className="course-year-section" key={group.year} aria-labelledby={`study-year-${group.year}`}>
          <header>
            <span className="course-year-label" id={`study-year-${group.year}`}><GraduationCap /><b>Study Year {group.year}</b></span>
            <span>{group.courses.length} {group.courses.length === 1 ? 'course' : 'courses'}</span>
          </header>
          <div className="workspace-course-grid">
            {group.courses.toSorted((a, b) => a.title.localeCompare(b.title)).map((course) =>
              <CourseCard key={course.id} course={course} section={section} actions={actions?.(course)} />)}
          </div>
        </section>
      ))}
    </div>
  )
}
