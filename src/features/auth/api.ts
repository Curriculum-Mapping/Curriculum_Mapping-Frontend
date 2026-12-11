import { WorkspaceError } from '../../services/workspaceService'
import { RetryAfter, retryDeadline, waitMessage } from './retryAfter'

let version = 0
const retryAfter = new RetryAfter()
const expiryListeners = new Set<() => void>()

export function sessionVersion() {
  return version
}

export function sessionChanged() {
  version++
  retryAfter.clear()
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
  checkCurrent()
  const now = Date.now()
  const pause = retryAfter.active(path, now)
  if (pause) throw new WorkspaceError(pause.code, waitMessage(pause.message, pause.until, now), pause.status)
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
    const code = body?.error?.code ?? 'REQUEST_FAILED'
    const message = body?.error?.message ?? (response.status === 429
      ? 'Too many requests. Try again shortly.'
      : 'The request failed. Try again.')
    const received = Date.now()
    const until = retryDeadline(response.headers.get('Retry-After'), body?.error?.retryAfter, received)
    if ((response.status === 429 || response.status === 503) && until > received) {
      retryAfter.remember(path, { code, message, status: response.status, until })
      throw new WorkspaceError(code, waitMessage(message, until, received), response.status)
    }
    throw new WorkspaceError(code, message, response.status)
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
