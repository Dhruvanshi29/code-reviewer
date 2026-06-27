import { useEffect, useState } from 'react'
import { ShieldCheck, Wrench } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { approveWorkflow, getWorkflow, listWorkflows, resumeWorkflow, retryWorkflow, startWorkflow, type WorkflowResponse } from '../api/reviewApi'
import { WorkflowConsole, WorkflowHistory } from '../components/WorkflowConsole'
import { useWorkflowStream } from '../hooks/useWorkflowStream'
import { useReviewStore } from '../store/reviewStore'

const SAMPLE_PATCH = `diff --git a/backend/main.py b/backend/main.py
index 1234567..89abcde 100644
--- a/backend/main.py
+++ b/backend/main.py
@@ -1,3 +1,4 @@
 import os
+import json
 from fastapi import FastAPI
`

export default function AutoFixApproval() {
  const files = useReviewStore((state) => state.files)
  const [searchParams, setSearchParams] = useSearchParams()
  const [workflow, setWorkflow] = useState<WorkflowResponse | null>(null)
  const [history, setHistory] = useState<WorkflowResponse[]>([])
  const [patch, setPatch] = useState(SAMPLE_PATCH)
  const selectedWorkflowId = searchParams.get('workflowId')

  useEffect(() => {
    listWorkflows({ workflowType: 'auto_fix_verifier', limit: 30 }).then(setHistory).catch(() => setHistory([]))
  }, [workflow?.id, workflow?.status])

  useEffect(() => {
    if (!selectedWorkflowId) return
    getWorkflow(selectedWorkflowId).then(setWorkflow).catch(() => setWorkflow(null))
  }, [selectedWorkflowId])

  useWorkflowStream(workflow?.id ?? null, Boolean(workflow && !['completed', 'rejected', 'failed'].includes(workflow.status)), setWorkflow)

  const launch = async () => {
    const response = await startWorkflow('auto_fix_verifier', files, { patch }, true)
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  const approve = async () => {
    if (!workflow) return
    const response = await approveWorkflow(workflow.id, true, 'Approved from auto-fix approval page')
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  const reject = async () => {
    if (!workflow) return
    const response = await approveWorkflow(workflow.id, false, 'Rejected from auto-fix approval page')
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  const retry = async () => {
    if (!workflow) return
    const response = await retryWorkflow(workflow.id, 'Retrying auto-fix verifier')
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  const resume = async () => {
    if (!workflow) return
    const response = await resumeWorkflow(workflow.id, 'Resuming auto-fix verifier')
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  return (
    <div className="min-h-screen bg-[#17110c] px-6 py-8 text-neutral-100">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="rounded-[28px] border border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-transparent p-8">
          <div className="flex items-center gap-3">
            <Wrench className="h-8 w-8 text-amber-300" />
            <div>
              <p className="text-sm uppercase tracking-[0.28em] text-amber-300">Approval Gate</p>
              <h1 className="text-4xl font-black text-white">Auto-fix Approval</h1>
            </div>
          </div>
          <p className="mt-4 max-w-3xl text-sm leading-6 text-neutral-300">
            Proposed changes stay behind a manual approval gate. The verifier records the decision and only completes after the approval step resolves.
          </p>
          <textarea
            value={patch}
            onChange={(event) => setPatch(event.target.value)}
            className="mt-6 h-56 w-full rounded-2xl border border-neutral-800 bg-black/20 p-4 font-mono text-sm text-neutral-200 outline-none"
            placeholder="Paste a unified diff here for verification."
          />
          <button onClick={launch} className="mt-6 rounded-2xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300">
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Start Verifier</span>
          </button>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.45fr_0.85fr]">
          <WorkflowConsole
            workflow={workflow}
            title="Verifier State"
            subtitle="This view focuses on approval safety. No destructive auto-apply action occurs without a recorded approval."
            onApprove={approve}
            onReject={reject}
            onRetry={retry}
            onResume={resume}
          />
          <WorkflowHistory
            workflows={history}
            selectedWorkflowId={workflow?.id ?? null}
            onSelect={(item) => {
              setWorkflow(item)
              setSearchParams({ workflowId: item.id })
            }}
            buildHref={(item) => `/workflow/autofix?workflowId=${item.id}`}
          />
        </div>
      </div>
    </div>
  )
}
