import axios from 'axios'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, RefreshCw, ShieldCheck, DollarSign, Activity } from 'lucide-react'
import { adminGetCacheStats, adminGetCostSummary, adminListAuditLogs, getDeepHealth } from '../api/reviewApi'
import {
  parseAuditLogPage,
  parseCostSummary,
  parseHealthCheck,
  type AuditLogEntry,
  type CostSummary,
  type HealthCheck,
} from '../lib/schemas'
import EmptyState from '../components/EmptyState'
import { getErrorMessage } from '../lib/errors'
import { useToast } from '../lib/toastContext'

const PAGE_SIZE = 25

function StatCard({
  label,
  value,
  icon,
  sub,
}: {
  label: string
  value: string
  icon: React.ReactNode
  sub?: string
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 shadow-lg">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>
          <div className="mt-2 text-2xl font-semibold text-slate-100">{value}</div>
          {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
        </div>
        <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-300">{icon}</div>
      </div>
    </div>
  )
}

function OutcomePill({ outcome }: { outcome: string }) {
  const map: Record<string, string> = {
    success: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    failure: 'bg-red-500/15 text-red-300 ring-red-500/30',
    error: 'bg-red-500/15 text-red-300 ring-red-500/30',
    warning: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  }
  const cls = map[outcome] || 'bg-slate-500/15 text-slate-200 ring-slate-500/30'
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ring-1 ${cls}`}>
      {outcome}
    </span>
  )
}

export default function AdminAuditPage() {
  const { toast } = useToast()
  const [entries, setEntries] = useState<AuditLogEntry[]>([])
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(false)
  const [cost, setCost] = useState<CostSummary | null>(null)
  const [cache, setCache] = useState<{ hits: number; misses: number; hit_ratio: number; size: number } | null>(null)
  const [health, setHealth] = useState<HealthCheck | null>(null)
  const [filterAction, setFilterAction] = useState('')
  const [filterOutcome, setFilterOutcome] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [logsRaw, costRaw, cacheRaw, healthRaw] = await Promise.all([
        adminListAuditLogs({
          limit: PAGE_SIZE,
          offset: page * PAGE_SIZE,
          action: filterAction || undefined,
          outcome: filterOutcome || undefined,
        }),
        adminGetCostSummary(30),
        adminGetCacheStats(),
        getDeepHealth().catch(() => null),
      ])
      setEntries(parseAuditLogPage(logsRaw).items)
      setCost(parseCostSummary(costRaw))
      setCache(cacheRaw)
      if (healthRaw) setHealth(parseHealthCheck(healthRaw))
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined
      const message = status === 401 || status === 403 ? 'This page is for signed-in admins only.' : getErrorMessage(err)
      toast({ variant: 'error', title: 'Could not load the audit log', message })
    } finally {
      setLoading(false)
    }
  }, [filterAction, filterOutcome, page, toast])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial API synchronization
    void load()
  }, [load])

  const hitRatio = useMemo(() => (cache ? `${(cache.hit_ratio * 100).toFixed(1)}%` : '—'), [cache])

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-white/5 bg-slate-950/70 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500"
              aria-label="Back to home"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-lg font-semibold">Admin — Audit Log</h1>
              <p className="text-xs text-slate-400">
                Audit events, LLM cost, cache stats & deep health
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-200 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="LLM spend (30d)"
            value={cost ? `$${cost.total_usd.toFixed(2)}` : '—'}
            sub={cost ? `${cost.top_actors.length} actors` : undefined}
            icon={<DollarSign className="h-5 w-5" />}
          />
          <StatCard
            label="Cache hit ratio"
            value={hitRatio}
            sub={cache ? `${cache.hits} hits / ${cache.misses} misses` : undefined}
            icon={<Activity className="h-5 w-5" />}
          />
          <StatCard
            label="Cache size"
            value={cache ? `${cache.size}` : '—'}
            sub="entries"
            icon={<Activity className="h-5 w-5" />}
          />
          <StatCard
            label="Backend health"
            value={health?.status ?? '—'}
            sub={health?.checks?.database?.status ? `DB ${health.checks.database.status}` : undefined}
            icon={<ShieldCheck className="h-5 w-5" />}
          />
        </section>

        <section className="mt-8 rounded-2xl border border-white/10 bg-slate-900/40 p-4">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder="Filter by action…"
              value={filterAction}
              onChange={(e) => {
                setPage(0)
                setFilterAction(e.target.value)
              }}
              className="w-52 rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              aria-label="Filter by action"
            />
            <select
              value={filterOutcome}
              onChange={(e) => {
                setPage(0)
                setFilterOutcome(e.target.value)
              }}
              className="rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              aria-label="Filter by outcome"
            >
              <option value="">All outcomes</option>
              <option value="success">Success</option>
              <option value="failure">Failure</option>
              <option value="error">Error</option>
            </select>
            <div className="ml-auto text-xs text-slate-400">
              Page {page + 1} — {entries.length} entries
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-white/10">
            <table className="min-w-full divide-y divide-white/5 text-sm">
              <thead className="bg-white/5 text-left text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">Actor</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Resource</th>
                  <th className="px-3 py-2">Outcome</th>
                  <th className="px-3 py-2 text-right">Tokens</th>
                  <th className="px-3 py-2 text-right">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {entries.length === 0 && !loading && (
                  <tr>
                    <td colSpan={7} className="px-3 py-10">
                      <EmptyState
                        title="No audit events yet"
                        description="Perform a review, approve a workflow, or call an admin action to populate this log."
                      />
                    </td>
                  </tr>
                )}
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-white/5">
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-400">
                      {new Date(entry.created_at).toLocaleString()}
                    </td>
                    <td className="max-w-[200px] truncate px-3 py-2" title={entry.actor_subject}>
                      <div className="text-slate-100">{entry.actor_subject}</div>
                      <div className="text-[10px] uppercase tracking-wide text-slate-500">{entry.actor_scheme}</div>
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-emerald-300">{entry.action}</td>
                    <td className="max-w-[220px] truncate px-3 py-2 text-xs text-slate-300" title={`${entry.resource_type}:${entry.resource_id}`}>
                      {entry.resource_type || '—'}
                      {entry.resource_id ? ` · ${entry.resource_id.slice(0, 12)}…` : ''}
                    </td>
                    <td className="px-3 py-2">
                      <OutcomePill outcome={entry.outcome} />
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-slate-300">
                      {entry.prompt_tokens + entry.completion_tokens || '—'}
                    </td>
                    <td className="px-3 py-2 text-right text-xs text-slate-300">
                      {entry.cost_usd ? `$${entry.cost_usd.toFixed(4)}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-200 disabled:cursor-not-allowed disabled:opacity-40 hover:bg-white/10"
            >
              ← Previous
            </button>
            <button
              type="button"
              disabled={entries.length < PAGE_SIZE}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-200 disabled:cursor-not-allowed disabled:opacity-40 hover:bg-white/10"
            >
              Next →
            </button>
          </div>
        </section>

        {cost && cost.top_actors.length > 0 && (
          <section className="mt-8 rounded-2xl border border-white/10 bg-slate-900/40 p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-200">Top spenders (30d)</h2>
            <ul className="divide-y divide-white/5">
              {cost.top_actors.map((actor) => (
                <li key={actor.actor_subject} className="flex items-center justify-between py-2 text-sm">
                  <span className="truncate text-slate-200">{actor.actor_subject}</span>
                  <span className="text-slate-400">
                    {actor.calls} calls · <span className="text-emerald-300">${actor.total_usd.toFixed(4)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
