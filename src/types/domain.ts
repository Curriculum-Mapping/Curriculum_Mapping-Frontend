export type Role = 'LECTURER' | 'PROGRAM_COORDINATOR'
export type Theme = 'light' | 'dark'
export type CourseStatus = 'NO_SYLLABUS' | 'SYLLABUS_READY' | 'AWAITING_REVIEW' | 'CONFIRMED'

export interface Profile {
  id: string
  displayName: string
  email: string
  role: Role
  program: { id: string; code: string; name: string }
  theme: Theme
  hasCompletedOnboarding: boolean | null
  courseIds: string[]
}

export interface AcademicPeriod {
  id: string
  academicYear: string
  studyYear: number
  term: number
}

export interface Syllabus {
  id: string
  fileName: string
  version: number
  uploadedBy: string
  uploadedAt: string
  type: 'PDF' | 'DOCX'
}

export interface Draft {
  outcomes: string[]
  revision: number
  savedAt: string
  syllabusVersion: number
}

export interface LecturerOption {
  id: string
  displayName: string
  email: string
}

export interface CourseLecturer extends LecturerOption {
  confirmationStatus: 'CONFIRMED' | 'NOT_CONFIRMED'
  confirmedAt?: string
}

export interface Course {
  id: string
  code: string
  title: string
  credits: number
  studyHours: number
  description: string
  period: AcademicPeriod
  status: CourseStatus
  syllabus?: Syllabus
  confirmedOutcomes: string[]
  confirmedCloCount?: number
  draft?: Draft
  confirmedBy?: string
  confirmedAt?: string
  approvedLecturerIds?: string[]
  updatedAt?: string
  lecturers?: CourseLecturer[]
}

export type ActivityType = 'COURSE_CREATED' | 'COURSE_UPDATED' | 'SYLLABUS_UPLOADED' | 'RESCANNED' | 'DRAFT_SAVED' | 'CLO_CONFIRMED' | 'EXPORTED'

export interface ActivityRecord {
  id: string
  actor: string
  type: ActivityType
  action: string
  courseId: string
  courseCode: string
  courseTitle: string
  period: AcademicPeriod
  details: string
  occurredAt: string
}

export interface CourseInput {
  code: string
  title: string
  credits: number
  studyHours: number
  description: string
  academicYear: string
  studyYear: number
  term: number
}
