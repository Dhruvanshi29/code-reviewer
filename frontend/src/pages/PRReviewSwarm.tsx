import { useEffect, useState } from 'react'
import { Rocket, Users } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { getWorkflow, listWorkflows, resumeWorkflow, retryWorkflow, startWorkflow, type WorkflowResponse } from '../api/reviewApi'
import { WorkflowConsole, WorkflowHistory } from '../components/WorkflowConsole'
import { useWorkflowStream } from '../hooks/useWorkflowStream'
import { useReviewStore } from '../store/reviewStore'

export default function PRReviewSwarm() {
  const files = useReviewStore((state) => state.files)
  const [searchParams, setSearchParams] = useSearchParams()
  const [workflow, setWorkflow] = useState<WorkflowResponse | null>(null)
  const [history, setHistory] = useState<WorkflowResponse[]>([])
  const selectedWorkflowId = searchParams.get('workflowId')

  useEffect(() => {
    listWorkflows({ workflowType: 'pr_review_swarm', limit: 30 }).then(setHistory).catch(() => setHistory([]))
  }, [workflow?.id, workflow?.status])

  useEffect(() => {
    if (!selectedWorkflowId) return
    getWorkflow(selectedWorkflowId).then(setWorkflow).catch(() => setWorkflow(null))
  }, [selectedWorkflowId])

  useWorkflowStream(workflow?.id ?? null, Boolean(workflow && !['completed', 'rejected', 'failed'].includes(workflow.status)), setWorkflow)

  const launch = async () => {
    const response = await startWorkflow('pr_review_swarm', files, {}, true)
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  const retry = async () => {
    if (!workflow) return
    const response = await retryWorkflow(workflow.id, 'Retrying PR review swarm')
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  const resume = async () => {
    if (!workflow) return
    const response = await resumeWorkflow(workflow.id, 'Resuming PR review swarm')
    setSearchParams({ workflowId: response.id })
    setWorkflow(response)
  }

  return (
    <div className="min-h-screen bg-[#0b131d] px-6 py-8 text-neutral-100">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="rounded-[28px] border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 to-transparent p-8">
          <div className="flex items-center gap-3">
            <Users className="h-8 w-8 text-cyan-300" />
            <div>
              <p className="text-sm uppercase tracking-[0.28em] text-cyan-300">Workflow</p>
              <h1 className="text-4xl font-black text-white">PR Review Swarm</h1>
            </div>
          </div>
          <p className="mt-4 max-w-3xl text-sm leading-6 text-neutral-300">
            Runs the existing multi-agent orchestrator as a reusable workflow and captures the triage trail as persisted steps.
          </p>
          <button onClick={launch} className="mt-6 rounded-2xl bg-cyan-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-300">
            <span className="inline-flex items-center gap-2"><Rocket className="h-4 w-4" /> Launch Swarm</span>
          </button>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.45fr_0.85fr]">
          <WorkflowConsole workflow={workflow} title="Workflow Details" subtitle="This flow reuses the existing orchestrator and records each stage as auditable workflow state." onRetry={retry} onResume={resume} />
          <WorkflowHistory
            workflows={history}
            selectedWorkflowId={workflow?.id ?? null}
            onSelect={(item) => {
              setWorkflow(item)
              setSearchParams({ workflowId: item.id })
            }}
            buildHref={(item) => `/workflow/pr-swarm?workflowId=${item.id}`}
          />
        </div>
      </div>
    </div>
  )
}
