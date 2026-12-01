import { WorkspaceError } from '../../services/workspaceService'

let version = 0
const expiryListeners = new Set<() => void>()

export function sessionVersion() {
  return version
}

export function sessionChanged() {
  version++
}

export function onSessionExpired(listener: () => void) {
  expiryListeners.add(listener)
  return () => { expiryListeners.delete(listener) }
}

export async function request<T>(
  path: string,
  options?: RequestInit,
  read?: (response: Response) => Promise<T>,
): Promise<T> {
  const started = version
  const checkCurrent = () => {
    if (version !== started || options?.signal?.aborted) throw new DOMException('Request is no longer current', 'AbortError')
  }
  let response: Response
  try {
    response = await fetch(`/api${path}`, { ...options, credentials: 'same-origin' })
  } catch (error) {
    checkCurrent()
    throw new WorkspaceError('NETWORK_ERROR', 'Unable to reach the server. Try again.', undefined, error)
  }
  checkCurrent()
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    checkCurrent()
    if (response.status === 401 && !['/auth/sign-in', '/auth/me'].includes(path)) {
      expiryListeners.forEach((listener) => listener())
    }
    throw new WorkspaceError(body?.error?.code ?? 'REQUEST_FAILED',
      body?.error?.message ?? 'The request failed. Try again.', response.status)
  }
  if (response.status === 204) return undefined as T
  try {
    const result = await (read ? read(response) : response.json())
    checkCurrent()
    return result
  } catch (error) {
    checkCurrent()
    throw new WorkspaceError('INVALID_RESPONSE', 'The server returned an unreadable response. Try again.', response.status, error)
  }
}
