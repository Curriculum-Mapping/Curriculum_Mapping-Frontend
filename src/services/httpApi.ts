import { request } from '../features/auth/api'
import type { AcademicPeriod, ActivityRecord, CloItem, ConfirmedSet, Course, CourseSummary, Draft, ExtractionRun,
  Profile, Syllabus } from '../types/domain'
import { downloadFile } from '../utils/downloads'
import { WorkspaceError } from './workspaceService'
import type { CourseOverview, CourseSelection, HistoryVersion, Page, WorkspaceService } from './workspaceService'

type PeriodDto = Omit<AcademicPeriod, 'academicYear' | 'academicYearId'> & {
  academicYear: { id: string; label: string }
}
type CourseDto = Omit<CourseSummary, 'period'> & { academicPeriod: PeriodDto }
type SyllabusDto = {
  id: string; originalFilename: string | null; versionNumber: number; createdAt: string; mimeType: string | null
  preparationStatus: Syllabus['preparationStatus'] | null; uploadedByName?: string; sourceType?: 'UPLOAD' | 'MANUAL'
}
type DraftDto = { items: CloItem[]; revision: number; updatedAt: string; updatedByName?: string; sourceExtractionId: string | null }
type DetailDto = CourseDto & {
  teachingLecturers?: Course['teachingLecturers']
  currentSyllabus: SyllabusDto | null; draft: DraftDto | null; reviewRevision: number
  latestConfirmedCloSet: ConfirmedSet | null; latestExtraction: ExtractionRun | null
  detectedSyllabusTitle?: string | null
  reviewSourceSyllabusTitle?: string | null
}
type HistoryDto = { currentSyllabusId: string | null; syllabusVersions: Array<SyllabusDto & {
  isCurrent?: boolean; uploadedById?: string; uploadedByRole?: Profile['role']
  draft: DraftDto | null; reviewRevision: number; confirmedCloSets: HistoryVersion['confirmedSets']
  extractionRuns: HistoryVersion['extractionRuns']
}> }
type ActivityDto = {
  id: string; actor: { displayName: string; email: string }; targetId: string | null
  course: Pick<CourseDto, 'id' | 'code' | 'title' | 'academicPeriod'> & { deletedAt?: string | null }
  actionType: ActivityRecord['type']; occurredAt: string
}

function period({ id, academicYear, studyYear, term }: PeriodDto): AcademicPeriod {
  return { id, academicYearId: academicYear.id, academicYear: academicYear.label, studyYear, term }
}

function summary({ academicPeriod, ...course }: CourseDto): CourseSummary {
  return { ...course, period: period(academicPeriod) }
}

function syllabus(dto: SyllabusDto): Syllabus {
  return {
    id: dto.id, fileName: dto.originalFilename ?? 'Manual CLO entry', version: dto.versionNumber, uploadedAt: dto.createdAt,
    uploadedBy: dto.uploadedByName, preparationStatus: dto.preparationStatus ?? undefined,
    type: dto.sourceType === 'MANUAL' ? 'MANUAL' : dto.mimeType === 'application/pdf' ? 'PDF' : 'DOCX',
  }
}

function draft(value: DraftDto | null, version: number): Draft | undefined {
  if (!value) return undefined
  const { items, revision, updatedAt, updatedByName, sourceExtractionId } = value
  return { items, revision, savedAt: updatedAt, updatedByName, sourceExtractionId, syllabusVersion: version,
    outcomes: items.map(({ statement }) => statement) }
}

function detail(dto: DetailDto): Course {
  const current = dto.currentSyllabus ? syllabus(dto.currentSyllabus) : undefined
  const latestConfirmedSet = dto.latestConfirmedCloSet ?? undefined
  return { ...summary(dto), syllabus: current, draft: current ? draft(dto.draft, current.version) : undefined,
    teachingLecturers: dto.teachingLecturers,
    reviewRevision: dto.reviewRevision, latestConfirmedSet, latestExtraction: dto.latestExtraction ?? undefined,
    detectedSyllabusTitle: dto.detectedSyllabusTitle,
    reviewSourceSyllabusTitle: dto.reviewSourceSyllabusTitle,
    confirmedOutcomes: latestConfirmedSet?.items.map(({ statement }) => statement) ?? [] }
}

function query(values: object) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') params.set(key, String(value))
  return params.toString()
}

function json(method: string, body: object): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

const id = encodeURIComponent

async function file(response: Response) {
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1]
  let filename = /filename="([^"]+)"/i.exec(disposition)?.[1]
  if (encoded) {
    try { filename = decodeURIComponent(encoded) } catch { /* use the regular filename */ }
  }
  return { blob: await response.blob(), filename }
}

export const httpApi: WorkspaceService = {
  async session(signal) {
    try {
      return await request<Profile>('/auth/me', { signal })
    } catch (error) {
      if (error instanceof WorkspaceError && error.status === 401) return null
      throw error
    }
  },
  signIn: (email, password) => request('/auth/sign-in', json('POST', { email, password })),
  signOut: () => request<void>('/auth/sign-out', { method: 'POST', keepalive: true, signal: AbortSignal.timeout(5000) }),
  async academicPeriods(signal) {
    return (await request<PeriodDto[]>('/academic-periods', { signal })).map(period)
  },
  async createAcademicPeriod(input) {
    return period(await request<PeriodDto>('/academic-periods', json('POST', input)))
  },
  async courseOptions(academicPeriodId, signal) {
    const options = await request<Array<Pick<CourseDto, 'id' | 'code' | 'title' | 'academicPeriod' | 'specializationIds'>>>(
      `/course-options?${query({ academicPeriodId })}`, { signal })
    return options.map(({ academicPeriod, ...course }) => ({ ...course, period: period(academicPeriod) }))
  },
  selections: (signal) => request<CourseSelection>('/lecturers/me/courses', { signal }),
  saveSelections: (courseIds, preferredSpecializations) => request<CourseSelection>('/lecturers/me/courses', json('PUT', { courseIds, preferredSpecializations })),
  addSelections: (courseIds, preferredSpecializations) => request<CourseSelection>('/lecturers/me/courses', json('POST', { courseIds, preferredSpecializations })),
  lecturers: (signal) => request('/lecturers', { signal }),
  removeSelection: (courseId) => request<void>(`/lecturers/me/courses/${id(courseId)}`, { method: 'DELETE' }),
  async listCourses(filters, signal) {
    const page = await request<Page<CourseDto>>(`/courses?${query(filters)}`, { signal })
    return { ...page, items: page.items.map(summary) }
  },
  overview: (filters, signal) => request<CourseOverview>(`/courses/overview?${query(filters)}`, { signal }),
  async courseDetail(courseId, signal) {
    return detail(await request<DetailDto>(`/courses/${id(courseId)}`, { signal }))
  },
  async courseHistory(courseId, signal) {
    const history = await request<HistoryDto>(`/courses/${id(courseId)}/history`, { signal })
    return history.syllabusVersions.map((version) => ({
      syllabus: syllabus(version), reviewRevision: version.reviewRevision,
      isCurrent: version.isCurrent ?? version.id === history.currentSyllabusId,
      uploadedById: version.uploadedById, uploadedByRole: version.uploadedByRole,
      draft: draft(version.draft, version.versionNumber), confirmedSets: version.confirmedCloSets,
      extractionRuns: version.extractionRuns,
    }))
  },
  confirmedSet: (setId, signal) => request<ConfirmedSet>(`/clo-sets/${id(setId)}`, { signal }),
  async listActivities(filters, signal) {
    const page = await request<Page<ActivityDto>>(`/activities?${query(filters)}`, { signal })
    return { ...page, items: page.items.map((event) => ({
      id: event.id, actor: event.actor.displayName, actorEmail: event.actor.email, targetId: event.targetId ?? undefined,
      type: event.actionType, action: '', courseId: event.course.id, courseCode: event.course.code,
      courseTitle: event.course.title, courseDeleted: Boolean(event.course.deletedAt),
      period: period(event.course.academicPeriod), occurredAt: event.occurredAt,
    })) }
  },
  saveTheme: (theme) => request('/auth/me/preferences', json('PATCH', { theme })),
  async createCourse(input) {
    return summary(await request<CourseDto>('/courses', json('POST', input)))
  },
  async updateCourse(courseId, input) {
    return summary(await request<CourseDto>(`/courses/${id(courseId)}`, json('PATCH', input)))
  },
  deleteCourse: (courseId) => request(`/courses/${id(courseId)}`, { method: 'DELETE' }),
  async upload(courseId, source) {
    const body = new FormData()
    body.set('file', source)
    return syllabus(await request<SyllabusDto>(`/courses/${id(courseId)}/syllabi`, { method: 'POST', body }))
  },
  syllabusFile: (syllabusId, variant, signal) => request(`/syllabi/${id(syllabusId)}/file?${query({ variant })}`, { signal }, file),
  syllabusPreparation: (syllabusId, signal) => request(`/syllabi/${id(syllabusId)}/preparation`, { signal }),
  retrySyllabusPreparation: (syllabusId, signal) => request(`/syllabi/${id(syllabusId)}/preparation`, { method: 'POST', signal }),
  queueExtraction: (syllabusId, key) => request(`/syllabi/${id(syllabusId)}/extractions`, {
    method: 'POST', headers: { 'Idempotency-Key': key },
  }),
  extraction: (runId, signal) => request(`/extractions/${id(runId)}`, { signal }),
  saveReview: (syllabusId, input, confirm) => request(
    `/syllabi/${id(syllabusId)}/${confirm ? 'confirm' : 'draft'}`, json(confirm ? 'POST' : 'PUT', input)),
  async startManualReview(courseId, input, confirm) {
    const saved = await request<{ revision: number; syllabus: SyllabusDto }>(
      `/courses/${id(courseId)}/manual-review/${confirm ? 'confirm' : 'draft'}`, json(confirm ? 'POST' : 'PUT', input))
    return { revision: saved.revision, syllabus: syllabus(saved.syllabus) }
  },
  cancelConfirmation: (setId, expectedRevision) => request(
    `/clo-sets/${id(setId)}/cancel-confirmation`, json('POST', { expectedRevision })),
  async exportConfirmed(setId, format) {
    const attachment = await request(`/clo-sets/${id(setId)}/export?${query({ format })}`, undefined, file)
    downloadFile(attachment.blob, attachment.filename ?? `clos-${setId}.${format}`)
  },
}
