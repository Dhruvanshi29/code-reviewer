import { useEffect, useState } from 'react'
import { Flag, Gauge } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { approveWorkflow, getWorkflow, listWorkflows, resumeWorkflow, retryWorkflow, startWorkflow, type WorkflowResponse } from '../api/reviewApi'
import { WorkflowConsole, WorkflowHistory } from '../components/WorkflowConsole'
import { useWorkflowStream } from '../hooks/useWorkflowStream'
import { useReviewStore } from '../store/reviewStore'

export default function ReleaseCaptain() {
  const files = useReviewStore((state) => state.files)
  const [searchParams, setSearchParams] = useSearchParams()
  const [workflow, setWorkflow] = useState<WorkflowResponse | null>(null)
  const [history, setHistory] = useState<WorkflowResponse[]>([])
  const selectedWorkflowId = searchParams.get('workflowId')

  useEffect(() => {
    listWorkflows({ workflowType: 'release_captain', limit: 30 }).then(setHistory).catch(() => setHistory([]))
  }, [workflow?.id, workflow?.status])

  useEffect(() => {
    if (!selectedWorkflowId) return
    getWorkflow(selectedWorkflowId).then(setWorkflow).catch(() => setWorkflow(null))
  }, [selectedWorkflowId])

  useWorkflowStream(workflow?.id ?? null, Boolean(workflow && !['completed', 'rejected', 'failed'].includes(workflow.status)), setWorkflow)

  const launch = async () => {
    const response = await startWorkflow('release_captain', files, {}, true)
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  const approve = async () => {
    if (!workflow) return
    const response = await approveWorkflow(workflow.id, true, 'Release review approved')
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  const reject = async () => {
    if (!workflow) return
    const response = await approveWorkflow(workflow.id, false, 'Release review rejected')
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  const retry = async () => {
    if (!workflow) return
    const response = await retryWorkflow(workflow.id, 'Retrying release captain')
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  const resume = async () => {
    if (!workflow) return
    const response = await resumeWorkflow(workflow.id, 'Resuming release captain')
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  return (
    <div className="min-h-screen bg-[#0f1612] px-4 md:px-6 py-6 md:py-8 text-neutral-100">
      <div className="mx-auto max-w-7xl space-y-6 md:space-y-8">
        <header className="rounded-2xl md:rounded-[28px] border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 to-transparent p-4 md:p-8">
          <div className="flex items-center gap-2 md:gap-3">
            <Flag className="h-6 w-6 md:h-8 md:w-8 text-emerald-300" />
            <div>
              <p className="text-xs md:text-sm uppercase tracking-[0.28em] text-emerald-300">Release Readiness</p>
              <h1 className="text-2xl md:text-4xl font-black text-white">Release Captain</h1>
            </div>
          </div>
          <p className="mt-3 md:mt-4 max-w-3xl text-xs md:text-sm leading-5 md:leading-6 text-neutral-300">
            Captures release decisions as an auditable workflow, with a manual gate before the readiness summary is finalized.
          </p>
          <button onClick={launch} className="mt-4 md:mt-6 rounded-xl md:rounded-2xl bg-emerald-400 px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-bold text-slate-950 transition hover:bg-emerald-300">
            <span className="inline-flex items-center gap-1.5 md:gap-2"><Gauge className="h-3 w-3 md:h-4 md:w-4" /> Start Release Review</span>
          </button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_0.85fr] gap-4 md:gap-6">
          <WorkflowConsole
            workflow={workflow}
            title="Release Workflow"
            subtitle="Use this workflow to pause, review, and finalize readiness with step-by-step persisted state."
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
            buildHref={(item) => `/workflow/release-captain?workflowId=${item.id}`}
          />
        </div>
      </div>
    </div>
  )
}
