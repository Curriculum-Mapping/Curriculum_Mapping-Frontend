import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'

export function useWorkspaceData<T>(load: (signal: AbortSignal) => Promise<T>, invalidateOnChange = true, dataRevision = 0) {
  const { revision } = useApp()
  const [attempt, setAttempt] = useState(0)
  const refresh = invalidateOnChange ? revision : 0
  const [result, setResult] = useState<{ load: typeof load; data?: T; error?: string }>()

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ load, data }) },
      (failure: unknown) => {
        if (!controller.signal.aborted && !(failure instanceof DOMException && failure.name === 'AbortError')) {
          setResult({ load, error: failure instanceof Error ? failure.message : 'Could not load workspace data.' })
        }
      },
    )
    return () => controller.abort()
  }, [load, refresh, dataRevision, attempt])

  return {
    data: result?.load === load ? result.data : undefined,
    error: result?.load === load ? result.error : undefined,
    retry: () => { setResult(undefined); setAttempt((value) => value + 1) },
  }
}
