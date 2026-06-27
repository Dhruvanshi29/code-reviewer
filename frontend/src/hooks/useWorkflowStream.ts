import { useEffect } from 'react'

import { API_BASE_URL, type WorkflowResponse } from '../api/reviewApi'

export function useWorkflowStream(
  workflowId: string | null,
  enabled: boolean,
  setWorkflow: React.Dispatch<React.SetStateAction<WorkflowResponse | null>>,
) {
  useEffect(() => {
    if (!workflowId || !enabled) return

    const stream = new EventSource(`${API_BASE_URL}/platform/workflows/${workflowId}/stream`)
    stream.onmessage = (event) => {
      if (event.data === '[DONE]') {
        stream.close()
        return
      }
      const payload = JSON.parse(event.data) as WorkflowResponse
      setWorkflow(payload)
    }
    stream.onerror = () => {
      stream.close()
    }

    return () => {
      stream.close()
    }
  }, [workflowId, enabled, setWorkflow])
}
