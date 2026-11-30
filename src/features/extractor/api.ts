import { ApiError, request } from '../auth/api'

export interface CourseOffering {
  id: string
  code: string
  title: string
  description: string | null
  academicPeriod: {
    academicYear: { label: string }
    studyYear: number
    term: number
  }
}

export interface CloItem {
  label: string | null
  statement: string
  sourcePage: number | null
}

export interface Syllabus {
  id: string
  versionNumber: number
  originalFilename: string
  preparationStatus: 'PENDING' | 'READY' | 'FAILED'
}

export interface ExtractionResult {
  suggestedCourseTitle: string | null
  suggestedCourseDescription: string | null
  clos: CloItem[]
  warnings: string[]
}

export interface ExtractionRun {
  id: string
  syllabusId?: string
  createdAt?: string
  status: 'QUEUED' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED'
  preparationStatus?: Syllabus['preparationStatus']
  result?: ExtractionResult
  failure?: { code: string; message: string }
}

export interface SavedReview {
  items: CloItem[]
  sourceExtractionId: string | null
}

interface Draft extends SavedReview {
  revision: number
}

interface ConfirmedSet extends SavedReview {
  id: string
  confirmedAt: string
  versionNumber: number
}

export interface CourseWorkspace extends CourseOffering {
  currentSyllabus: Syllabus | null
  latestExtraction: ExtractionRun | null
  latestConfirmedCloSet: ConfirmedSet | null
  draft: Draft | null
  reviewRevision: number
}

interface Page<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
}

function coursePath(courseId: string) {
  return `/courses/${encodeURIComponent(courseId)}`
}

function syllabusPath(syllabusId: string) {
  return `/syllabi/${encodeURIComponent(syllabusId)}`
}

export function periodLabel(course: CourseOffering) {
  const { academicYear, studyYear, term } = course.academicPeriod
  return `${academicYear.label.replace('-', '–')} · Year ${studyYear} · Term ${term}`
}

export function workspacePath(courseId: string) {
  return `/course-workspace/${encodeURIComponent(courseId)}`
}

export function extractorPath(courseId: string) {
  return `/extractor?courseId=${encodeURIComponent(courseId)}`
}

export async function getCourses(signal: AbortSignal) {
  const pageSize = 100
  const first = await request<Page<CourseOffering>>(`/courses?pageSize=${pageSize}`, { signal })
  const count = Math.ceil(first.total / first.pageSize)
  const rest = await Promise.all(Array.from({ length: Math.max(count - 1, 0) }, (_, index) =>
    request<Page<CourseOffering>>(`/courses?pageSize=${pageSize}&page=${index + 2}`, { signal }),
  ))
  return [first, ...rest].flatMap(({ items }) => items)
}

export function getWorkspace(courseId: string, signal?: AbortSignal) {
  return request<CourseWorkspace>(coursePath(courseId), { signal })
}

export function uploadSyllabus(courseId: string, file: File) {
  const data = new FormData()
  data.set('file', file)
  return request<Syllabus>(`${coursePath(courseId)}/syllabi`, { method: 'POST', body: data })
}

export function queueExtraction(syllabusId: string, idempotencyKey: string) {
  return request<ExtractionRun>(`${syllabusPath(syllabusId)}/extractions`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

export function getExtraction(extractionId: string, signal: AbortSignal) {
  return request<ExtractionRun>(`/extractions/${encodeURIComponent(extractionId)}`, { signal })
}

function json(method: 'PUT' | 'POST' | 'PATCH', body: object) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

export function saveReview(syllabusId: string, review: SavedReview, expectedRevision: number, confirm: boolean) {
  const path = `${syllabusPath(syllabusId)}/${confirm ? 'confirm' : 'draft'}`
  return request<{ draft: Draft | null; revision: number }>(path,
    json(confirm ? 'POST' : 'PUT', { ...review, expectedRevision }))
}

export function updateCourseDetails(courseId: string, fields: { title?: string; description?: string }) {
  return request<CourseOffering>(coursePath(courseId), json('PATCH', fields))
}

export function syllabusFile(syllabusId: string, variant: 'preview' | 'original' = 'preview') {
  return `/api${syllabusPath(syllabusId)}/file?variant=${variant}`
}

export function confirmedExport(setId: string, format: 'csv' | 'json') {
  return `/api/clo-sets/${encodeURIComponent(setId)}/export?format=${format}`
}

export function failureMessage(error: unknown, onExpired: () => void) {
  if (error instanceof ApiError && error.status === 401) {
    onExpired()
    return ''
  }
  return error instanceof ApiError ? error.message : 'Unable to reach the server. Try again.'
}
