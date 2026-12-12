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
}

export interface AcademicPeriod {
  id: string
  academicYearId: string
  academicYear: string
  studyYear: number
  term: number
}

export interface AcademicPeriodInput {
  startYear: number
  studyYear: number
  term: number
}

export interface Syllabus {
  id: string
  fileName: string
  version: number
  uploadedBy?: string
  uploadedAt: string
  type: 'PDF' | 'DOCX' | 'MANUAL'
  preparationStatus?: 'PENDING' | 'READY' | 'FAILED'
}

export interface CloItem {
  label: string | null
  statement: string
  sourcePage: number | null
}

export interface Draft {
  outcomes: string[]
  revision: number
  savedAt: string
  updatedByName?: string
  syllabusVersion: number
  items?: CloItem[]
  sourceExtractionId?: string | null
}

export interface ReviewInput {
  expectedRevision: number
  items: CloItem[]
  sourceExtractionId: string | null
}

export interface ConfirmedSet {
  id: string
  syllabusId: string
  versionNumber: number
  items: CloItem[]
  sourceExtractionId: string | null
  confirmedAt: string
  confirmedByName?: string
  cancelledAt?: string | null
  cancelledById?: string | null
  cancelledByName?: string | null
  isActive?: boolean
}

export interface ExtractionRun {
  id: string
  syllabusId: string
  status: 'QUEUED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED'
  stage?: 'NORMALIZING' | 'EXTRACTING_CLOS' | 'VALIDATING'
  createdAt: string
  requestedByName?: string
  preparationStatus?: Syllabus['preparationStatus']
  result?: {
    clos: CloItem[]
    warnings: string[]
    suggestedCourseTitle: string | null
    suggestedCourseDescription: string | null
    language?: { sourceLanguages: string[]; outputLanguage: 'en'; translationApplied: boolean }
    processing?: { totalMs?: number }
    quality?: {
      status: 'available' | 'unavailable'
      extractedCount: number
      precision: number | null
      recall: number | null
      f1: number | null
      unavailableReason?: string
    }
    sourceVerification?: { verifiedCount: number; extractedCount: number }
  }
  failure?: { code: string; message: string }
}

export interface SyllabusHistory {
  syllabus: Syllabus
  reviewRevision: number
  draft?: Draft
  confirmedSets: ConfirmedSet[]
  extractionRuns: ExtractionRun[]
}

export interface Course extends CourseMetadata {
  id: string
  period: AcademicPeriod
  preferredSpecializationId?: string | null
  teachingLecturers?: TeachingLecturer[]
  status: CourseStatus
  syllabus?: Syllabus
  confirmedOutcomes: string[]
  confirmedCloCount?: number
  draft?: Draft
  reviewRevision?: number
  latestConfirmedSet?: ConfirmedSet
  latestExtraction?: ExtractionRun
  detectedSyllabusTitle?: string | null
  reviewSourceSyllabusTitle?: string | null
  history?: SyllabusHistory[]
  confirmedBy?: string
  confirmedAt?: string
  updatedAt?: string
}

export type CourseSummary = Pick<Course, keyof CourseMetadata | 'id' | 'period' | 'status' | 'updatedAt' | 'preferredSpecializationId'> & {
  confirmedCloCount: number
  hasUploadedSyllabus?: boolean
  preparationStatus?: Syllabus['preparationStatus'] | null
}

export type TeachingLecturer = { id: string; displayName: string; preferredSpecialization?: { id: string; code: string; name: string } | null }

export type ActivityType = 'COURSE_CREATED' | 'COURSE_UPDATED' | 'COURSE_DELETED' | 'SYLLABUS_UPLOADED' | 'EXTRACTION_COMPLETED' | 'RESCAN_COMPLETED' | 'DRAFT_SAVED' | 'CLOS_CONFIRMED' | 'CLOS_CONFIRMATION_CANCELLED' | 'CLOS_EXPORTED'

export interface ActivityRecord {
  id: string
  actor: string
  actorEmail?: string
  targetId?: string
  type: ActivityType
  action: string
  courseId: string
  courseCode: string
  courseTitle: string
  courseDeleted?: boolean
  period: AcademicPeriod
  details?: string
  occurredAt: string
}

export interface CourseMetadata {
  code: string
  title: string
  credits: number
  studyHours: number
  description: string | null
  specializationIds?: string[]
}

export interface CourseInput extends CourseMetadata {
  academicPeriodId: string
}
