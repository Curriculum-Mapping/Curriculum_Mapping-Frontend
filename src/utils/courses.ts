import type { Course, CourseStatus, CourseSummary } from '../types/domain'
import type { CourseOverview, CourseQuery } from '../services/workspaceService'

export const statusLabels: Record<CourseStatus, string> = { NO_SYLLABUS: 'No syllabus', SYLLABUS_READY: 'Syllabus uploaded', AWAITING_REVIEW: 'Awaiting review', CONFIRMED: 'Confirmed' }
export const periodLabel = ({ period }: Pick<Course, 'period'>) => `${period.academicYear} · Year ${period.studyYear} · Term ${period.term}`

export type CourseSection = '/course-overview' | '/course-workspace'
export const courseDetailPath = (section: CourseSection, courseId: string) => `${section}/${encodeURIComponent(courseId)}`

export interface Filters { query: string; academicYearId: string; studyYear: string; term: string; status: CourseStatus | ''; lecturerId?: string }
export const emptyFilters: Filters = { query: '', academicYearId: '', studyYear: '', term: '', status: '' }

export function courseQuery(filters: Filters): CourseQuery {
  return {
    q: filters.query.trim() || undefined,
    academicYearId: filters.academicYearId || undefined,
    studyYear: Number(filters.studyYear) || undefined,
    term: Number(filters.term) || undefined,
    status: filters.status || undefined,
    lecturerId: filters.lecturerId || undefined,
  }
}

export function summarizeCourses(courses: CourseSummary[]): CourseOverview {
  const byStatus = { NO_SYLLABUS: 0, SYLLABUS_READY: 0, AWAITING_REVIEW: 0, CONFIRMED: 0 }
  let confirmedCloCount = 0
  for (const course of courses) {
    byStatus[course.status]++
    confirmedCloCount += course.confirmedCloCount
  }
  return {
    totalCourses: courses.length,
    withSyllabus: courses.length - byStatus.NO_SYLLABUS,
    withConfirmedClos: byStatus.CONFIRMED,
    confirmedCloCount,
    distinctTermCount: new Set(courses.map(({ period }) => period.term)).size,
    byStatus,
  }
}
