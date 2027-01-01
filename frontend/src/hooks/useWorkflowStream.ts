import { useEffect } from 'react'

import { API_BASE_URL, clientKey, type WorkflowResponse } from '../api/reviewApi'

const MAX_RECONNECT_ATTEMPTS = 5
const BASE_RECONNECT_DELAY_MS = 1000

export function useWorkflowStream(
  workflowId: string | null,
  enabled: boolean,
  setWorkflow: React.Dispatch<React.SetStateAction<WorkflowResponse | null>>,
  onError?: (message: string) => void,
) {
  useEffect(() => {
    if (!workflowId || !enabled) return

    let cancelled = false
    let stream: EventSource | null = null
    let reconnectTimer: number | null = null
    let attempts = 0

    const connect = () => {
      if (cancelled) return
      stream = new EventSource(`${API_BASE_URL}/platform/workflows/${workflowId}/stream?repository_key=${encodeURIComponent(clientKey())}`)

      stream.onmessage = (event) => {
        if (event.data === '[DONE]') {
          stream?.close()
          return
        }
        try {
          const payload = JSON.parse(event.data) as WorkflowResponse
          setWorkflow(payload)
          attempts = 0
        } catch (err) {
          onError?.(`Failed to parse workflow event: ${(err as Error).message}`)
        }
      }

      stream.onerror = () => {
        stream?.close()
        stream = null
        if (cancelled) return
        if (attempts >= MAX_RECONNECT_ATTEMPTS) {
          onError?.('Workflow stream disconnected. Please refresh.')
          return
        }
        // Exponential backoff with jitter to avoid thundering herd on the server.
        const delay = BASE_RECONNECT_DELAY_MS * Math.pow(2, attempts) + Math.floor(Math.random() * 250)
        attempts += 1
        reconnectTimer = window.setTimeout(connect, delay)
      }
    }

    connect()

    return () => {
      cancelled = true
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)
      stream?.close()
      stream = null
    }
  }, [workflowId, enabled, setWorkflow, onError])
}
