import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { WorkflowResponse, WorkflowStatus, WorkflowType } from '../api/reviewApi'
import { STATUS, WORKFLOWS } from '../lib/workflows'
import FileLink from './FileLink'
import { Empty, Severity } from './Page'

const BADGE: Partial<Record<WorkflowStatus, string>> = { completed: 'badge-low', failed: 'badge-high', rejected: 'badge-high', waiting_approval: 'badge-medium', running: 'badge bg-primary-900 text-primary-200' }

export const WorkflowBadge = ({ status }: { status: WorkflowStatus }) => (
  <span className={BADGE[status] ?? 'badge bg-neutral-800 text-neutral-200'}>{STATUS[status]}</span>
)

type Row = Record<string, unknown>

function Value({ name, value }: { name: string; value: unknown }) {
  if (Array.isArray(value)) {
    return value.every((v) => typeof v !== 'object')
      ? <ul className="list-disc space-y-1 pl-5">{value.map((v, i) => <li key={i}>{String(v)}</li>)}</ul>
      : <ul className="space-y-3">{value.map((v, i) => <li key={i} className="rounded-lg border border-neutral-800 p-4"><Details data={v as Row} /></li>)}</ul>
  }
  if (typeof value === 'object') return <Details data={value as Row} />
  if (name === 'severity') return <Severity level={String(value)} />
  if (name === 'file') return <FileLink file={String(value)} />
  return <>{String(value)}</>
}

/** Server data of any shape as readable label and value rows. */
export function Details({ data }: { data: Row }) {
  const entries = Object.entries(data).filter(([, value]) => value !== null && value !== '' && !(Array.isArray(value) && !value.length))
  return (
    <dl className="space-y-3">
      {entries.map(([name, value]) => (
        <div key={name} className="grid gap-1 sm:grid-cols-[9rem_1fr]">
          <dt className="text-sm text-neutral-400 first-letter:uppercase">{name.replace(/_/g, ' ')}</dt>
          <dd className="min-w-0 break-words text-neutral-100"><Value name={name} value={value} /></dd>
        </div>
      ))}
    </dl>
  )
}

export function WorkflowHistory({ workflows, selectedId }: { workflows: WorkflowResponse[]; selectedId?: string }) {
  const [status, setStatus] = useState<'all' | WorkflowStatus>('all')
  const [type, setType] = useState<'all' | WorkflowType>('all')
  const types = [...new Set(workflows.map((w) => w.workflow_type))]
  const shown = workflows.filter((w) => (status === 'all' || w.status === status) && (type === 'all' || w.workflow_type === type))

  if (!workflows.length) return <Empty>No runs yet. Start one and it will show up here.</Empty>
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="field w-auto">
          <option value="all">Any status</option>
          {[...new Set(workflows.map((w) => w.status))].map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
        </select>
        {types.length > 1 && (
          <select aria-label="Workflow" value={type} onChange={(e) => setType(e.target.value as typeof type)} className="field w-auto">
            <option value="all">Any workflow</option>
            {types.map((t) => <option key={t} value={t}>{WORKFLOWS[t].title}</option>)}
          </select>
        )}
      </div>
      <ul className="mt-4 divide-y divide-neutral-800 border-y border-neutral-800">
        {shown.map((w) => (
          <li key={w.id}>
            <Link to={`${WORKFLOWS[w.workflow_type].path}?workflowId=${w.id}`} aria-current={w.id === selectedId ? 'true' : undefined} className={`tap flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-3 hover:bg-neutral-900 ${w.id === selectedId ? 'bg-neutral-900' : ''}`}>
              <span className="font-semibold text-white">{WORKFLOWS[w.workflow_type].title}</span>
              <WorkflowBadge status={w.status} />
              <time dateTime={w.created_at} className="ml-auto text-sm text-neutral-400">{new Date(w.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
