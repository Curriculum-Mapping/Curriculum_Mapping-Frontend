import type { Course, CourseInput, CourseStatus, Profile, Theme } from '../types/domain'

/** Backend DTOs kept separate from UI models so HTTP integration stays at one boundary. */
export interface BackendProfile {
  id: string
  displayName: string
  email: string
  role: 'LECTURER' | 'PROGRAM_COORDINATOR'
  program: { id: string; code: string; name: string }
  theme: Theme
  hasCompletedOnboarding: boolean | null
}

export interface BackendAcademicPeriod {
  id: string
  academicYear: { id: string; label: string }
  studyYear: number
  term: number
}

export interface BackendCourseOffering {
  id: string
  courseId: string
  code: string
  title: string
  credits: number
  studyHours: number
  description: string | null
  academicPeriod: BackendAcademicPeriod
  status: CourseStatus
  confirmedCloCount: number
  updatedAt: string
}

export interface BackendPage<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface BackendCourseOverview {
  totalCourses: number
  withSyllabus: number
  withConfirmedClos: number
  confirmedCloCount: number
  byStatus: Record<CourseStatus, number>
}

export interface BackendLecturerSelections {
  courseIds: string[]
  hasCompletedOnboarding: boolean
}

export interface BackendErrorBody {
  error: { code: string; message: string }
}

export interface BackendCourseCreatePayload {
  academicPeriodId: string
  code: string
  title: string
  credits: number
  studyHours: number
  description: string | null
}

export type BackendCourseUpdatePayload = Partial<Omit<BackendCourseCreatePayload, 'academicPeriodId'>>

export function profileFromBackend(dto: BackendProfile, courseIds: string[] = []): Profile {
  return { ...dto, courseIds }
}

export function courseFromBackend(dto: BackendCourseOffering): Course {
  return {
    id: dto.courseId || dto.id,
    code: dto.code,
    title: dto.title,
    credits: dto.credits,
    studyHours: dto.studyHours,
    description: dto.description ?? '',
    period: {
      id: dto.academicPeriod.id,
      academicYear: dto.academicPeriod.academicYear.label,
      studyYear: dto.academicPeriod.studyYear,
      term: dto.academicPeriod.term,
    },
    status: dto.status,
    confirmedOutcomes: [],
    confirmedCloCount: dto.confirmedCloCount,
    updatedAt: dto.updatedAt,
  }
}

export function courseCreatePayload(input: CourseInput, academicPeriodId: string): BackendCourseCreatePayload {
  return {
    academicPeriodId,
    code: input.code,
    title: input.title,
    credits: input.credits,
    studyHours: input.studyHours,
    description: input.description || null,
  }
}

export const backendRoutes = {
  profile: '/auth/me',
  preferences: '/auth/me/preferences',
  periods: '/academic-periods',
  courseOptions: '/course-options',
  lecturerSelections: '/lecturers/me/courses',
  courses: '/courses',
  courseOverview: '/courses/overview',
  activities: '/activities',
} as const
