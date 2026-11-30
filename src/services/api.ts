import { mockApi } from './mockApi'
import type { CourseQuery, WorkspaceService } from './workspaceService'

// Integration seam: replace this export with an HTTP implementation that follows
// the backend team's contract. Components and context do not depend on fetch details.
export const api: WorkspaceService = mockApi

export async function listAllCourses(query: CourseQuery = {}) {
  const first = await api.listCourses({ ...query, page: 1, pageSize: 100 })
  const remainingPages = Math.max(0, Math.ceil(first.total / first.pageSize) - 1)
  const rest = await Promise.all(Array.from({ length: remainingPages }, (_, index) =>
    api.listCourses({ ...query, page: index + 2, pageSize: first.pageSize }),
  ))
  return [first, ...rest].flatMap(({ items }) => items)
}
