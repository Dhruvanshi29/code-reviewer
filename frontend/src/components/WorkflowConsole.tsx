import { useState } from 'react'
import { CheckCircle2, Clock3, Rocket, ShieldAlert, ShieldCheck, Sparkles, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

import type { WorkflowResponse, WorkflowType } from '../api/reviewApi'

const TITLES: Record<WorkflowType, string> = {
  pr_review_swarm: 'PR Review Swarm',
  auto_fix_verifier: 'Auto-fix Verifier',
  release_captain: 'Release Captain',
}

function statusIcon(status: WorkflowResponse['status'], approvalRequired: boolean) {
  if (status === 'completed') return <CheckCircle2 className="h-5 w-5 text-emerald-300" />
  if (status === 'rejected' || status === 'failed') return <XCircle className="h-5 w-5 text-rose-300" />
  if (approvalRequired || status === 'waiting_approval') return <ShieldCheck className="h-5 w-5 text-amber-300" />
  if (status === 'running') return <Rocket className="h-5 w-5 text-cyan-300" />
  return <Clock3 className="h-5 w-5 text-neutral-400" />
}

export function WorkflowConsole({
  workflow,
  title,
  subtitle,
  onApprove,
  onReject,
  onRetry,
  onResume,
}: {
  workflow: WorkflowResponse | null
  title: string
  subtitle: string
  onApprove?: () => void
  onReject?: () => void
  onRetry?: () => void
  onResume?: () => void
}) {
  return (
    <section className="rounded-2xl md:rounded-[28px] border border-neutral-800 bg-neutral-900/60 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 md:gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-neutral-500">{title}</p>
          <h2 className="mt-1 text-xl md:text-2xl font-bold text-white">{workflow ? TITLES[workflow.workflow_type] : 'No workflow started'}</h2>
          <p className="mt-2 max-w-3xl text-xs md:text-sm text-neutral-400">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2 md:gap-3">
          {workflow?.status === 'waiting_approval' && onApprove && onReject && (
            <>
              <button onClick={onApprove} className="rounded-xl md:rounded-2xl bg-emerald-400 px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm font-bold text-slate-950">Approve</button>
              <button onClick={onReject} className="rounded-xl md:rounded-2xl bg-rose-400 px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm font-bold text-slate-950">Reject</button>
            </>
          )}
          {workflow && ['rejected', 'failed'].includes(workflow.status) && onResume && onRetry && (
            <>
              <button onClick={onResume} className="rounded-xl md:rounded-2xl bg-cyan-400 px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm font-bold text-slate-950">Resume</button>
              <button onClick={onRetry} className="rounded-xl md:rounded-2xl bg-fuchsia-400 px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm font-bold text-slate-950">Retry</button>
            </>
          )}
        </div>
      </div>

      {!workflow ? (
        <div className="mt-4 md:mt-6 rounded-xl md:rounded-2xl border border-dashed border-neutral-700 bg-black/20 p-4 md:p-6 text-xs md:text-sm text-neutral-400">
          Launch a workflow to see step-by-step status and results here.
        </div>
      ) : (
        <div className="mt-4 md:mt-6 space-y-4 md:space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
            <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-black/20 p-3 md:p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Overall Status</p>
              <p className="mt-2 text-xl font-bold text-white">{workflow.status}</p>
            </div>
            <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-black/20 p-3 md:p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Current Step</p>
              <p className="mt-2 text-xl font-bold text-white">{workflow.execution_state.current_step_index}</p>
            </div>
            <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-black/20 p-3 md:p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">Approval Gate</p>
              <p className="mt-2 text-xl font-bold text-white">{workflow.requires_approval ? 'Enabled' : 'None'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
            {workflow.steps.map((step) => (
              <div key={step.id} className="rounded-xl md:rounded-2xl border border-neutral-800 bg-black/20 p-3 md:p-4">
                <div className="flex items-center gap-2 md:gap-3">
                  {statusIcon(step.status, step.approval_required)}
                  <div>
                    <p className="text-sm font-semibold text-white">{step.name}</p>
                    <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">{step.status}</p>
                  </div>
                </div>
                {Object.keys(step.details).length > 0 && (
                  <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-xs text-neutral-400">{JSON.stringify(step.details, null, 2)}</pre>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-xl md:rounded-2xl bg-black/20 p-3 md:p-5">
            <div className="flex items-center gap-2 md:gap-3">
              <Sparkles className="h-4 w-4 md:h-5 md:w-5 text-cyan-300" />
              <p className="font-semibold text-white text-sm md:text-base">Result</p>
            </div>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-xs md:text-sm text-neutral-300">{JSON.stringify(workflow.result, null, 2)}</pre>
          </div>
        </div>
      )}
    </section>
  )
}

export function WorkflowHistory({
  workflows,
  selectedWorkflowId,
  onSelect,
  buildHref,
}: {
  workflows: WorkflowResponse[]
  selectedWorkflowId?: string | null
  onSelect?: (workflow: WorkflowResponse) => void
  buildHref?: (workflow: WorkflowResponse) => string
}) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | WorkflowResponse['status']>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | WorkflowType>('all')

  const filteredWorkflows = workflows.filter((workflow) => {
    const matchesQuery = !query || workflow.id.toLowerCase().includes(query.toLowerCase()) || TITLES[workflow.workflow_type].toLowerCase().includes(query.toLowerCase())
    const matchesStatus = statusFilter === 'all' || workflow.status === statusFilter
    const matchesType = typeFilter === 'all' || workflow.workflow_type === typeFilter
    return matchesQuery && matchesStatus && matchesType
  })

  return (
    <section className="rounded-[28px] border border-neutral-800 bg-neutral-900/60 p-6">
      <div className="flex items-center gap-3">
        <ShieldAlert className="h-6 w-6 text-fuchsia-300" />
        <div>
          <h2 className="text-xl font-bold text-white">Recent Workflow Runs</h2>
          <p className="text-sm text-neutral-400">Observable and auditable workflow history.</p>
        </div>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by id or workflow"
          className="rounded-2xl border border-neutral-800 bg-black/20 px-4 py-3 text-sm text-neutral-200 outline-none placeholder:text-neutral-500"
        />
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as 'all' | WorkflowResponse['status'])}
          className="rounded-2xl border border-neutral-800 bg-black/20 px-4 py-3 text-sm text-neutral-200 outline-none"
        >
          <option value="all">All statuses</option>
          <option value="queued">Queued</option>
          <option value="running">Running</option>
          <option value="waiting_approval">Waiting approval</option>
          <option value="completed">Completed</option>
          <option value="rejected">Rejected</option>
          <option value="failed">Failed</option>
          <option value="pending">Pending</option>
        </select>
        <select
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value as 'all' | WorkflowType)}
          className="rounded-2xl border border-neutral-800 bg-black/20 px-4 py-3 text-sm text-neutral-200 outline-none"
        >
          <option value="all">All workflow types</option>
          <option value="pr_review_swarm">PR Review Swarm</option>
          <option value="auto_fix_verifier">Auto-fix Verifier</option>
          <option value="release_captain">Release Captain</option>
        </select>
      </div>
      <div className="mt-5 space-y-3">
        {filteredWorkflows.length === 0 ? (
          <p className="text-sm text-neutral-500">No workflow runs recorded yet.</p>
        ) : (
          filteredWorkflows.map((workflow) => {
            const className = `w-full rounded-2xl border bg-black/20 p-4 text-left ${selectedWorkflowId === workflow.id ? 'border-cyan-400/60' : 'border-neutral-800'}`
            const content = (
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-white">{TITLES[workflow.workflow_type]}</p>
                  <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">{workflow.status}</p>
                  <p className="mt-1 text-xs text-neutral-500">{workflow.id}</p>
                </div>
                <p className="text-xs text-neutral-500">Step {workflow.execution_state.current_step_index}</p>
              </div>
            )
            if (buildHref) {
              return (
                <Link key={workflow.id} to={buildHref(workflow)} onClick={() => onSelect?.(workflow)} className={className}>
                  {content}
                </Link>
              )
            }
            return (
              <button key={workflow.id} onClick={() => onSelect?.(workflow)} className={className}>
                {content}
              </button>
            )
          })
        )}
      </div>
    </section>
  )
}
