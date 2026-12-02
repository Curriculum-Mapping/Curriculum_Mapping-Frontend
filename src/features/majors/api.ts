import { request } from '../auth/api'

export type Specialization = { id: string; code: string; name: string }
type CurriculumInput = { name: string; code: string; plos: Array<{ code: string; statement: string }> }

function create<T>(path: string, data: object) {
  return request<T>(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  })
}

export const programApi = {
  specializations: (signal: AbortSignal) => request<Specialization[]>('/program/specializations', { signal }),
  createSpecialization: (input: CurriculumInput) => create<Specialization>('/program/specializations', input),
  createDegreeProgram: (input: CurriculumInput & { coordinator: { displayName: string; email: string; password: string } }) =>
    create<{ major: Specialization; coordinatorEmail: string; ploCount: number }>('/majors', input),
}
