import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { WorkspaceError } from './workspaceService'

export function useWorkspaceData<T>(load: () => Promise<T>, invalidateOnChange = true) {
  const { revision, expireSession } = useApp()
  const [attempt, setAttempt] = useState(0)
  const refresh = invalidateOnChange ? revision : 0
  const [result, setResult] = useState<{ load: typeof load; data?: T; error?: string }>()
  useEffect(() => {
    let active = true
    load().then(
      (data) => { if (active) setResult({ load, data }) },
      (failure: unknown) => {
        if (!active) return
        if (failure instanceof WorkspaceError && failure.code === 'UNAUTHENTICATED') expireSession()
        else setResult({ load, error: failure instanceof Error ? failure.message : 'Could not load workspace data.' })
      },
    )
    return () => { active = false }
  }, [load, refresh, attempt, expireSession])

  return {
    data: result?.load === load ? result.data : undefined,
    error: result?.load === load ? result.error : undefined,
    retry: () => { setResult(undefined); setAttempt((value) => value + 1) },
  }
}
