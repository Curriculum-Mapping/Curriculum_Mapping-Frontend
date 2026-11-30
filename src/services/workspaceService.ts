import type {
  AcademicPeriod, ActivityRecord, ActivityType, Course, CourseInput, CourseMetadata,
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
  byStatus: Record<CourseStatus, number>
}

export interface ActivityQuery extends PaginationQuery {
  searchBy: 'user' | 'course'
  q?: string
  actionType?: ActivityType
  from?: string
  to?: string
}

export type CourseOption = Pick<Course, 'id' | 'code' | 'title' | 'period'>
export type HistoryVersion = Omit<SyllabusHistory, 'confirmedSets' | 'extractionRuns'> & {
  confirmedSets: Array<{ id: string; versionNumber: number; confirmedCloCount: number }>
  extractionRuns: Array<Pick<ExtractionRun, 'id' | 'status' | 'createdAt'>>
}

export class WorkspaceError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

export interface WorkspaceService {
  session(): Promise<Profile | null>
  signIn(email: string, password: string): Promise<Profile>
  signOut(): Promise<void>
  academicPeriods(): Promise<AcademicPeriod[]>
  listCourses(query: CourseQuery & PaginationQuery): Promise<Page<CourseSummary>>
  overview(query: CourseQuery): Promise<CourseOverview>
  courseDetail(courseId: string): Promise<Course>
  courseHistory(courseId: string): Promise<HistoryVersion[]>
  listActivities(query: ActivityQuery): Promise<Page<ActivityRecord>>
  saveTheme(theme: Theme): Promise<{ theme: Theme }>
  createCourse(input: CourseInput): Promise<CourseSummary>
  updateCourse(courseId: string, input: Partial<CourseMetadata>): Promise<CourseSummary>
  upload(courseId: string, file: File): Promise<Syllabus>
  syllabusFile(syllabusId: string, variant: 'preview' | 'original'): Promise<Blob | null>
  queueExtraction(syllabusId: string, idempotencyKey: string): Promise<Pick<ExtractionRun, 'id' | 'status'>>
  extraction(extractionId: string): Promise<ExtractionRun>
  saveReview(syllabusId: string, input: ReviewInput, confirm: boolean): Promise<{ revision: number }>
  exportConfirmed(confirmedSetId: string, format: 'csv' | 'json'): Promise<void>
}
