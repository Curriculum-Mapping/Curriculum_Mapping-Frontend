export interface Profile {
  id: string
  displayName: string
  email: string
  role: 'LECTURER' | 'PROGRAM_COORDINATOR'
  program: { id: string; code: string; name: string }
  theme: 'light' | 'dark'
  hasCompletedOnboarding: boolean | null
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, message: string, code = 'REQUEST_FAILED') {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, { ...options, credentials: 'same-origin' })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new ApiError(response.status, body?.error?.message ?? 'The request failed. Try again.', body?.error?.code)
  }
  if (response.status === 204) return undefined as T
  return response.json()
}

export function homeFor(profile: Profile) {
  if (profile.role === 'PROGRAM_COORDINATOR') return '/course-overview'
  return profile.hasCompletedOnboarding ? '/course-workspace' : '/setup/courses'
}
