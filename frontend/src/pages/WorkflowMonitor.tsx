import { useEffect, useState } from 'react'
import { ArrowRight, Workflow } from 'lucide-react'
import { Link } from 'react-router-dom'

import { listWorkflows, type WorkflowResponse } from '../api/reviewApi'
import { WorkflowHistory } from '../components/WorkflowConsole'
import { useReviewStore } from '../store/reviewStore'

const WORKFLOWS = [
  { title: 'PR Review Swarm', path: '/workflow/pr-swarm', description: 'Run the existing agent swarm and consolidate reviewer findings.' },
  { title: 'Auto-fix Verifier', path: '/workflow/autofix', description: 'Pause on approval, then verify proposed patch safety.' },
  { title: 'Release Captain', path: '/workflow/release-captain', description: 'Pause on approval, then calculate release readiness and next action.' },
]

export default function WorkflowMonitor() {
  const files = useReviewStore((state) => state.files)
  const [workflows, setWorkflows] = useState<WorkflowResponse[]>([])

  useEffect(() => {
    listWorkflows({ limit: 40 }).then(setWorkflows).catch(() => setWorkflows([]))
  }, [files])

  return (
    <div className="min-h-screen bg-[#0d1220] px-4 md:px-6 py-6 md:py-8 text-neutral-100">
      <div className="mx-auto max-w-7xl space-y-6 md:space-y-8">
        <header className="rounded-2xl md:rounded-[28px] border border-indigo-500/20 bg-gradient-to-br from-indigo-500/10 to-transparent p-4 md:p-8">
          <div className="flex items-center gap-2 md:gap-3">
            <Workflow className="h-6 w-6 md:h-8 md:w-8 text-indigo-300" />
            <div>
              <p className="text-xs md:text-sm uppercase tracking-[0.28em] text-indigo-300">Phase 4</p>
              <h1 className="text-2xl md:text-4xl font-black text-white">Workflow Monitor</h1>
            </div>
          </div>
          <p className="mt-3 md:mt-4 max-w-3xl text-xs md:text-sm leading-5 md:leading-6 text-neutral-300">
            Launch agentic workflows with auditable step status, approval gates, and persisted execution state. PR Review Swarm reuses the current agents, while Auto-fix Verifier and Release Captain stop for approval before proceeding.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
          {WORKFLOWS.map((item) => (
            <Link key={item.path} to={item.path} className="rounded-xl md:rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 md:p-6 text-left transition hover:border-indigo-400/30 hover:bg-neutral-900">
              <ArrowRight className="h-5 w-5 md:h-6 md:w-6 text-indigo-300" />
              <h2 className="mt-3 md:mt-4 text-lg md:text-xl font-bold text-white">{item.title}</h2>
              <p className="mt-2 text-xs md:text-sm text-neutral-400">{item.description}</p>
            </Link>
          ))}
        </section>

        <WorkflowHistory
          workflows={workflows}
          buildHref={(item) => {
            if (item.workflow_type === 'pr_review_swarm') return `/workflow/pr-swarm?workflowId=${item.id}`
            if (item.workflow_type === 'auto_fix_verifier') return `/workflow/autofix?workflowId=${item.id}`
            return `/workflow/release-captain?workflowId=${item.id}`
          }}
        />
      </div>
    </div>
  )
}
