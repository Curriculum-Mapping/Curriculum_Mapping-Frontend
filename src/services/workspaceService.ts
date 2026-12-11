import type {
  AcademicPeriod, AcademicPeriodInput, ActivityRecord, ActivityType, ConfirmedSet, Course, CourseInput, CourseMetadata,
  CourseStatus, CourseSummary, ExtractionRun, Profile, ReviewInput, Syllabus, SyllabusHistory, Theme,
} from '../types/domain'

interface PaginationQuery {
  page: number
  pageSize: number
}

export interface Page<T> extends PaginationQuery {
  items: T[]
  total: number
}

export interface CourseQuery {
  sort?: 'studyYear'
  specializationId?: string
  lecturerId?: string
  academicYearId?: string
  academicPeriodId?: string
  studyYear?: number
  term?: number
  status?: CourseStatus
  q?: string
}

export interface CourseOverview {
  totalCourses: number
  withSyllabus: number
  withConfirmedClos: number
  confirmedCloCount: number
  distinctTermCount: number
  byStatus: Record<CourseStatus, number>
}

export interface ActivityQuery extends PaginationQuery {
  searchBy: 'user' | 'course'
  q?: string
  actionType?: ActivityType
  from?: string
  to?: string
}

export type CourseOption = Pick<Course, 'id' | 'code' | 'title' | 'period' | 'specializationIds'>
export type HistoryVersion = Omit<SyllabusHistory, 'confirmedSets' | 'extractionRuns'> & {
  isCurrent?: boolean
  uploadedById?: string
  uploadedByRole?: Profile['role']
  confirmedSets: Array<Pick<ConfirmedSet, 'id' | 'versionNumber' | 'confirmedAt' | 'confirmedByName' | 'cancelledAt' | 'cancelledByName' | 'isActive'> & { confirmedCloCount: number; confirmedById?: string }>
  extractionRuns: Array<Pick<ExtractionRun, 'id' | 'status' | 'createdAt' | 'requestedByName'>>
}

export class WorkspaceError extends Error {
  readonly code: string
  readonly status?: number

  constructor(code: string, message: string, status?: number, cause?: unknown) {
    super(message, { cause })
    this.code = code
    this.status = status
  }
}

export interface CourseSelection {
  courseIds: string[]
  preferredSpecializations?: Record<string, string>
  hasCompletedOnboarding: boolean
}

export interface SyllabusPreparation {
  status: NonNullable<Syllabus["preparationStatus"]> | null
  failure: string | null
  isCurrent: boolean
}

export interface WorkspaceService {
  session(signal?: AbortSignal): Promise<Profile | null>
  signIn(email: string, password: string): Promise<Profile>
  signOut(): Promise<void>
  academicPeriods(signal?: AbortSignal): Promise<AcademicPeriod[]>
  createAcademicPeriod(input: AcademicPeriodInput): Promise<AcademicPeriod>
  courseOptions(periodId?: string, signal?: AbortSignal): Promise<CourseOption[]>
  selections(signal?: AbortSignal): Promise<CourseSelection>
  saveSelections(courseIds: string[], preferredSpecializations?: Record<string, string | null>): Promise<CourseSelection>
  addSelections(courseIds: string[], preferredSpecializations?: Record<string, string | null>): Promise<CourseSelection>
  lecturers(signal?: AbortSignal): Promise<Array<{ id: string; displayName: string }>>
  removeSelection(courseId: string): Promise<void>
  confirmedSet(id: string, signal?: AbortSignal): Promise<ConfirmedSet>
  listCourses(query: CourseQuery & PaginationQuery, signal?: AbortSignal): Promise<Page<CourseSummary>>
  overview(query: CourseQuery, signal?: AbortSignal): Promise<CourseOverview>
  courseDetail(courseId: string, signal?: AbortSignal): Promise<Course>
  courseHistory(courseId: string, signal?: AbortSignal): Promise<HistoryVersion[]>
  listActivities(query: ActivityQuery, signal?: AbortSignal): Promise<Page<ActivityRecord>>
  saveTheme(theme: Theme): Promise<{ theme: Theme }>
  createCourse(input: CourseInput): Promise<CourseSummary>
  updateCourse(courseId: string, input: Partial<CourseMetadata>): Promise<CourseSummary>
  deleteCourse(courseId: string): Promise<void>
  upload(courseId: string, file: File): Promise<Syllabus>
  syllabusPreparation(syllabusId: string, signal?: AbortSignal): Promise<SyllabusPreparation>
  retrySyllabusPreparation(syllabusId: string, signal?: AbortSignal): Promise<SyllabusPreparation>
  syllabusFile(syllabusId: string, variant: 'preview' | 'original', signal?: AbortSignal): Promise<{ blob: Blob; filename?: string }>
  queueExtraction(syllabusId: string, idempotencyKey: string): Promise<Pick<ExtractionRun, 'id' | 'status'>>
  extraction(extractionId: string, signal?: AbortSignal): Promise<ExtractionRun>
  saveReview(syllabusId: string, input: ReviewInput, confirm: boolean): Promise<{ revision: number }>
  startManualReview(courseId: string, input: ReviewInput, confirm: boolean): Promise<{ revision: number; syllabus: Syllabus }>
  cancelConfirmation(setId: string, expectedRevision: number): Promise<{ revision: number }>
  exportConfirmed(confirmedSetId: string, format: 'csv' | 'json'): Promise<void>
}
