import { httpApi } from './httpApi'
import type { CourseQuery } from './workspaceService'

export const api = httpApi

export async function listAllCourses(query: CourseQuery = {}, signal?: AbortSignal) {
  const first = await api.listCourses({ ...query, page: 1, pageSize: 100 }, signal)
  const remaining = Math.max(0, Math.ceil(first.total / first.pageSize) - 1)
  const rest = await Promise.all(Array.from({ length: remaining }, (_, index) =>
    api.listCourses({ ...query, page: index + 2, pageSize: first.pageSize }, signal)))
  return [first, ...rest].flatMap(({ items }) => items)
}
