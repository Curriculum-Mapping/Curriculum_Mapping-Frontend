import { useEffect, useState } from 'react'
import { failureMessage, getWorkspace } from './api'
import type { CourseWorkspace } from './api'

type WorkspaceResponse = { data: CourseWorkspace } | { error: string }

export function useWorkspace(courseId: string, onExpired: () => void) {
  const [response, setResponse] = useState<WorkspaceResponse | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getWorkspace(courseId, controller.signal).then((data) => {
      if (!controller.signal.aborted) setResponse({ data })
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResponse({ error: failureMessage(error, onExpired) })
    })
    return () => controller.abort()
  }, [courseId, attempt, onExpired])

  return {
    response,
    retry() {
      setResponse(null)
      setAttempt((value) => value + 1)
    },
  }
}
