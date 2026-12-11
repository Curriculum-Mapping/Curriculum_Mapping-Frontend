import { request } from '../auth/api'

export type Plo = { id: string; code: string; statement: string }
export type ConfirmedClo = { id: string; label: string | null; position: number; statement: string }
export type MappingLink = { cloId: string; ploId: string; reason: string }
type LecturerWorkspace = { id: string; displayName: string }
export type MappingState = {
  confirmed: { id: string; versionNumber: number; items: ConfirmedClo[] } | null
  major: { id: string; code: string; name: string }
  majorPlos: Plo[]
  lecturer?: LecturerWorkspace | null
  lecturers?: LecturerWorkspace[]
  inputVersion: string
  revision: number
  status: 'NOT_SAVED' | 'NEEDS_REVIEW' | 'SAVED'
  links: MappingLink[]
}

type PublicationSummary = {
  id: string
  label: string
  publishedAt: string
  publishedById: string
  publishedBy: string
}

export type CurriculumPublication = PublicationSummary & {
  snapshot: {
    scope: { id: string; code: string | null; name: string | null }
    academicYear: { id: string; label: string }
    plos: Plo[]
    courses: {
      id: string
      code: string
      title: string
      studyYear: number
      term: number
      status: 'SAVED' | 'NEEDS_REVIEW' | 'PENDING'
      mappings: {
        lecturer: LecturerWorkspace
        confirmed: NonNullable<MappingState['confirmed']>
        revision: number
        links: MappingLink[]
        plos?: Plo[]
      }[]
    }[]
  }
}

function write<T>(path: string, method: 'POST' | 'PUT', body: object) {
  return request<T>(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
}

const mappingPath = (courseId: string) => `/courses/${encodeURIComponent(courseId)}/mapping`
const catalogPath = '/program/plos'

function scopedPath(path: string, specializationId?: string, lecturerId?: string) {
  const params = new URLSearchParams()
  if (specializationId) params.set('specializationId', specializationId)
  if (lecturerId) params.set('lecturerId', lecturerId)
  return params.size ? `${path}?${params}` : path
}

export const mapperApi = {
  catalog: (signal: AbortSignal, specializationId?: string) => request<Plo[]>(scopedPath(catalogPath, specializationId), { signal }),
  savePlo: (data: Omit<Plo, 'id'>, id?: string, specializationId?: string) =>
    write<Plo>(scopedPath(id ? `${catalogPath}/${encodeURIComponent(id)}` : catalogPath, specializationId), id ? 'PUT' : 'POST', data),
  course: (id: string, signal: AbortSignal, specializationId?: string, lecturerId?: string) =>
    request<MappingState>(scopedPath(mappingPath(id), specializationId, lecturerId), { signal }),
  suggest: (id: string, inputVersion: string, key: string, specializationId?: string) =>
    request<{ links: MappingLink[] }>(scopedPath(mappingPath(id) + '/suggestions', specializationId), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({ inputVersion }),
    }),
  save: (id: string, { inputVersion, revision }: MappingState, links: MappingLink[], specializationId?: string) =>
    write<MappingState>(scopedPath(mappingPath(id), specializationId), 'PUT', { inputVersion, revision, links }),
}

const publicationsPath = '/curriculum-publications'
const publicationPath = (id: string) => `${publicationsPath}/${encodeURIComponent(id)}`

export const publicationApi = {
  list: (academicYearId: string, signal: AbortSignal, specializationId?: string) => {
    const params = new URLSearchParams({ academicYearId })
    if (specializationId) params.set('specializationId', specializationId)
    return request<PublicationSummary[]>(`${publicationsPath}?${params}`, { signal })
  },
  publish: (academicYearId: string, label: string, specializationId?: string) =>
    write<CurriculumPublication>(scopedPath(publicationsPath, specializationId), 'POST', { academicYearId, label }),
  get: (id: string, signal: AbortSignal) => request<CurriculumPublication>(publicationPath(id), { signal }),
  csv: (id: string) => request<Blob>(publicationPath(id) + '/export', undefined, (response) => response.blob()),
}

export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Unable to complete this action.'
