import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { approveWorkflow, getWorkflow, listWorkflows, resumeWorkflow, retryWorkflow, startWorkflow, type WorkflowResponse, type WorkflowType } from '../api/reviewApi'
import { Page, Section } from '../components/Page'
import { Details, WorkflowBadge, WorkflowHistory } from '../components/WorkflowConsole'
import { useWorkflowStream } from '../hooks/useWorkflowStream'
import { getErrorMessage } from '../lib/errors'
import { WORKFLOWS } from '../lib/workflows'
import { useReviewStore } from '../store/reviewStore'

const FINISHED = ['completed', 'rejected', 'failed']

export default function WorkflowPage({ type }: { type: WorkflowType }) {
  const info = WORKFLOWS[type]
  const files = useReviewStore((s) => s.files)
  const [params, setParams] = useSearchParams()
  const id = params.get('workflowId')
  const [workflow, setWorkflow] = useState<WorkflowResponse | null>(null)
  const [history, setHistory] = useState<WorkflowResponse[]>([])
  const [patch, setPatch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const needsPatch = type === 'auto_fix_verifier'

  useEffect(() => {
    listWorkflows({ workflowType: type, limit: 30 }).then(setHistory).catch((err: unknown) => setError(getErrorMessage(err)))
  }, [type, workflow?.id, workflow?.status])

  useEffect(() => {
    if (!id) return
    let active = true
    getWorkflow(id).then((w) => { if (active) setWorkflow(w) }).catch((err: unknown) => { if (active) setError(getErrorMessage(err)) })
    return () => { active = false }
  }, [id])

  useWorkflowStream(workflow?.id ?? null, Boolean(workflow && !FINISHED.includes(workflow.status)), setWorkflow, setError)

  const act = async (request: Promise<WorkflowResponse>) => {
    setBusy(true)
    setError(null)
    try {
      const next = await request
      setWorkflow(next)
      setParams({ workflowId: next.id })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page title={info.title} intro={info.description}>
      <div className="max-w-3xl">
        {needsPatch && (
          <>
            <label htmlFor="patch" className="block text-sm font-medium text-neutral-200">Proposed change (diff)</label>
            <textarea id="patch" value={patch} onChange={(e) => setPatch(e.target.value)} spellCheck={false} placeholder={'--- a/app.py\n+++ b/app.py'} className="field mb-3 mt-1.5 h-48 font-mono" />
          </>
        )}
        <button onClick={() => void act(startWorkflow(type, files, needsPatch ? { patch } : {}, true))} disabled={busy || !files.length || (needsPatch && !patch.trim())} className="btn-primary">{info.start}</button>
        {!files.length && <p className="mt-3 text-sm text-neutral-300">Load a project in the <Link to="/app?import" className="font-medium text-primary-300 underline underline-offset-4">editor</Link> first.</p>}
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      </div>

      {workflow && (
        <Section title="This run">
          <div className="panel space-y-5 p-4 md:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <WorkflowBadge status={workflow.status} />
              <div className="ml-auto flex gap-3">
                {workflow.status === 'waiting_approval' && (
                  <>
                    <button disabled={busy} onClick={() => void act(approveWorkflow(workflow.id, false))} className="btn-secondary">Reject</button>
                    <button disabled={busy} onClick={() => void act(approveWorkflow(workflow.id, true))} className="btn-primary">Approve</button>
                  </>
                )}
                {['rejected', 'failed'].includes(workflow.status) && (
                  <>
                    <button disabled={busy} onClick={() => void act(retryWorkflow(workflow.id))} className="btn-secondary">Start over</button>
                    <button disabled={busy} onClick={() => void act(resumeWorkflow(workflow.id))} className="btn-primary">Continue</button>
                  </>
                )}
              </div>
            </div>
            <ol className="divide-y divide-neutral-800 border-y border-neutral-800">
              {workflow.steps.map((step) => (
                <li key={step.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-3"><span className="font-semibold text-white">{step.name}</span><WorkflowBadge status={step.status} /></div>
                  {Object.keys(step.details).length > 0 && (
                    <details className="mt-1"><summary className="tap cursor-pointer py-1 text-sm text-neutral-300 hover:text-white">Details</summary><div className="mt-2"><Details data={step.details} /></div></details>
                  )}
                </li>
              ))}
            </ol>
            <Details data={workflow.result} />
          </div>
        </Section>
      )}

      <Section title="Past runs"><WorkflowHistory workflows={history} selectedId={workflow?.id} /></Section>
    </Page>
  )
}
