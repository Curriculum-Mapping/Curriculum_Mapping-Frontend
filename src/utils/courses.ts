import type { Course, CourseStatus, Profile } from '../types/domain'

export const statusLabels: Record<CourseStatus, string> = { NO_SYLLABUS: 'No Syllabus', SYLLABUS_READY: 'Syllabus Ready', AWAITING_REVIEW: 'Awaiting Review', CONFIRMED: 'Confirmed' }
export const periodLabel = (course: Course) => `${course.period.academicYear} · Year ${course.period.studyYear} · Term ${course.period.term}`
export const confirmedCloCount = (course: Course) => course.confirmedCloCount ?? course.confirmedOutcomes.length

export interface Filters { query: string; academicYear: string; studyYear: string; term: string; status: string }
export const emptyFilters: Filters = { query: '', academicYear: '', studyYear: '', term: '', status: '' }

export function filterCourses<T extends { code: string; title: string; period: { academicYear: string; studyYear: number; term: number }; status: string }>(courses: T[], filters: Filters) {
  const query = filters.query.toLowerCase().trim()
  return courses.filter((course) => (!query || `${course.code} ${course.title}`.toLowerCase().includes(query)) && (!filters.academicYear || course.period.academicYear === filters.academicYear) && (!filters.studyYear || course.period.studyYear === Number(filters.studyYear)) && (!filters.term || course.period.term === Number(filters.term)) && (!filters.status || course.status === filters.status))
}

export function accessibleCourses(profile: Profile, courses: Course[]) {
  return profile.role === 'PROGRAM_COORDINATOR' ? courses : courses.filter((course) => profile.courseIds.includes(course.id))
}
