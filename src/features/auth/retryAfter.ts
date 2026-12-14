type Scope = 'api' | 'sign-in' | 'session-end' | 'upload' | 'extraction' | 'mapping' | 'poll'
type Pause = { scope: Scope; until: number; code: string; message: string; status: number }

function scopeOf(path: string): Scope {
  if (path === '/auth/sign-in') return 'sign-in'
  if (path === '/auth/sign-out') return 'session-end'
  if (/^\/courses\/[^/]+\/syllabi$/.test(path)) return 'upload'
  if (/^\/syllabi\/[^/]+\/extractions$/.test(path)) return 'extraction'
  if (path.split('?')[0].endsWith('/mapping/suggestions')) return 'mapping'
  if (/^\/extractions\/[^/]+$/.test(path)) return 'poll'
  return 'api'
}

export function retryDeadline(header: string | null, body: unknown, now: number) {
  const supplied = header?.trim()
  if (supplied) {
    if (/^\d+$/.test(supplied)) {
      const until = now + Number(supplied) * 1000
      if (Number.isSafeInteger(until)) return until
    } else {
      const date = Date.parse(supplied)
      if (Number.isFinite(date)) return date
    }
  }
  return typeof body === 'number' && Number.isSafeInteger(now + body * 1000) && body > 0
    ? now + body * 1000
    : now
}

export class RetryAfter {
  private readonly pauses = new Map<Scope, Pause>()

  clear() { this.pauses.clear() }

  remember(path: string, pause: Omit<Pause, 'scope'>) {
    let scope = scopeOf(path)
    if (pause.code === 'API_RATE_LIMIT' || (pause.code === 'RATE_LIMIT_STORE_BUSY' && scope !== 'sign-in' && scope !== 'session-end')) scope = 'api'
    if ((this.pauses.get(scope)?.until ?? 0) < pause.until) this.pauses.set(scope, { ...pause, scope })
  }

  active(path: string, now: number) {
    const scope = scopeOf(path)
    const usesApi = scope !== 'sign-in' && scope !== 'session-end'
    let longest: Pause | undefined
    for (const [key, pause] of this.pauses) {
      if (pause.until <= now) this.pauses.delete(key)
      else if ((key === scope || (key === 'api' && usesApi))
        && (!longest || longest.until < pause.until)) longest = pause
    }
    return longest
  }
}

export function waitMessage(message: string, until: number, now: number) {
  const seconds = Math.ceil((until - now) / 1000)
  const unit = seconds < 60 ? 'second' : 'minute'
  const amount = unit === 'second' ? seconds : Math.ceil(seconds / 60)
  const duration = `${amount} ${unit}${amount === 1 ? '' : 's'}`
  return `${message} You can retry in ${duration}.`
}
