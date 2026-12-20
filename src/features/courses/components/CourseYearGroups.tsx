import { GraduationCap } from 'lucide-react'
import type { ReactNode } from 'react'
import type { CourseSummary } from '../../../types/domain'
import type { CourseSection } from '../../../utils/courses'
import '../courses.css'
import CourseCard from './CourseCard'

export default function CourseYearGroups({ courses, section, actions }: {
  courses: CourseSummary[]; section: CourseSection; actions?: (course: CourseSummary) => ReactNode
}) {
  const years = new Map<number, Map<number, CourseSummary[]>>()
  for (const course of courses) {
    const { studyYear, term } = course.period
    const terms = years.get(studyYear) ?? new Map<number, CourseSummary[]>()
    const items = terms.get(term) ?? []
    items.push(course)
    terms.set(term, items)
    years.set(studyYear, terms)
  }

  return (
    <div className="course-year-groups">
      {Array.from(years, ([year, terms]) => ({ year, terms, count: [...terms.values()].flat().length })).map(({ year, terms, count }) => (
        <section className="course-year-section" key={year} aria-labelledby={`study-year-${year}`}>
          <header>
            <span className="course-year-label" id={`study-year-${year}`}><GraduationCap /><b>Study Year {year}</b></span>
            <span>{count} {count === 1 ? 'course' : 'courses'}</span>
          </header>
          {Array.from(terms, ([term, items]) => (
            <section className="course-term-section" key={term} aria-labelledby={`study-year-${year}-term-${term}`}>
              <h3 id={`study-year-${year}-term-${term}`}>Term {term}</h3>
              <div className="workspace-course-grid">
                {items.map((course) =>
                  <CourseCard key={course.id} course={course} section={section} actions={actions?.(course)} />)}
              </div>
            </section>
          ))}
        </section>
      ))}
    </div>
  )
}
