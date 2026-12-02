import { request } from '../auth/api'

export type Plo = { id: string; code: string; statement: string }
export type ConfirmedClo = { id: string; label: string | null; position: number; statement: string }
export type MappingLink = { cloId: string; ploId: string; reason: string }
export type MappingState = {
  confirmed: { id: string; versionNumber: number; items: ConfirmedClo[] } | null
  major: { id: string; code: string; name: string }
  majorPlos: Plo[]
  inputVersion: string
  revision: number
  status: 'NOT_SAVED' | 'NEEDS_REVIEW' | 'SAVED'
  links: MappingLink[]
}

function write<T>(path: string, method: 'POST' | 'PUT', body: object) {
  return request<T>(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
}

const mappingPath = (courseId: string) => `/courses/${encodeURIComponent(courseId)}/mapping`
const catalogPath = '/program/plos'

export const mapperApi = {
  catalog: (signal: AbortSignal) => request<Plo[]>(catalogPath, { signal }),
  savePlo: (data: Omit<Plo, 'id'>, id?: string) =>
    write<Plo>(id ? `${catalogPath}/${encodeURIComponent(id)}` : catalogPath, id ? 'PUT' : 'POST', data),
  course: (id: string, signal: AbortSignal) => request<MappingState>(mappingPath(id), { signal }),
  suggest: (id: string, inputVersion: string) =>
    write<{ links: MappingLink[] }>(mappingPath(id) + '/suggestions', 'POST', { inputVersion }),
  save: (id: string, { inputVersion, revision }: MappingState, links: MappingLink[]) =>
    write<MappingState>(mappingPath(id), 'PUT', { inputVersion, revision, links }),
}

export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Unable to complete this action.'
