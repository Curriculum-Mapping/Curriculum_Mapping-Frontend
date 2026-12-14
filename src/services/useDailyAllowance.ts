import { useCallback, useEffect, useState } from 'react'
import { request } from '../features/auth/api'

type Operation = 'extraction' | 'mapping'
type DailyAllowance = { limit: number; remaining: number; resetAt: string }

export type AllowanceActions = { exhausted: boolean; resetAt?: string; refresh: () => void }

export function useDailyAllowance(operation: Operation) {
  const [allowance, setAllowance] = useState<DailyAllowance>()
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((previous) => previous + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    void request<Record<Operation, DailyAllowance>>('/ai/allowances', { signal: controller.signal }).then(
      (result) => {
        if (controller.signal.aborted) return
        setAllowance(result[operation])
        setFailed(false)
      },
      () => {
        if (controller.signal.aborted) return
        setFailed(true)
        setAllowance((last) => last && Date.parse(last.resetAt) > Date.now() ? last : undefined)
      },
    )
    return () => controller.abort()
  }, [operation, revision])

  useEffect(() => {
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [refresh])

  useEffect(() => {
    if (!allowance) return
    const timer = window.setTimeout(refresh, Math.max(1000, Date.parse(allowance.resetAt) - Date.now() + 100))
    return () => window.clearTimeout(timer)
  }, [allowance, refresh])

  const name = operation === 'extraction' ? 'Daily extractions' : 'Daily AI mappings'
  const label = allowance
    ? `${name}: ${allowance.remaining} of ${allowance.limit} remaining`
    : failed ? `${name}: unavailable` : `${name}: loading…`
  return { label, exhausted: allowance?.remaining === 0, resetAt: allowance?.resetAt, refresh }
}
