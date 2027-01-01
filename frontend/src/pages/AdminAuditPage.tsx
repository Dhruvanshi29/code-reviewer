import axios from 'axios'
import { useCallback, useEffect, useState } from 'react'
import { adminGetCacheStats, adminGetCostSummary, adminListAuditLogs, getDeepHealth } from '../api/reviewApi'
import { Facts, Page, Result, Section } from '../components/Page'
import { useRequest } from '../hooks/useRequest'
import { parseAuditLogPage, parseCostSummary, parseHealthCheck } from '../lib/schemas'

const PAGE_SIZE = 25
const OUTCOMES: Record<string, string> = { success: 'badge-low', failure: 'badge-high', error: 'badge-high', warning: 'badge-medium' }

async function load(page: number, action: string, outcome: string) {
  try {
    const [logs, cost, cache, health] = await Promise.all([
      adminListAuditLogs({ limit: PAGE_SIZE, offset: page * PAGE_SIZE, action: action || undefined, outcome: outcome || undefined }),
      adminGetCostSummary(30),
      adminGetCacheStats() as Promise<{ hits: number; misses: number; hit_ratio: number; size: number }>,
      getDeepHealth().then(parseHealthCheck).catch(() => null),
    ])
    return { entries: parseAuditLogPage(logs).items, cost: parseCostSummary(cost), cache, health }
  } catch (err) {
    const status = axios.isAxiosError(err) ? err.response?.status : undefined
    throw status === 401 || status === 403 ? new Error('This page is for signed-in admins only.') : err
  }
}

export default function AdminAuditPage() {
  const [page, setPage] = useState(0)
  const [action, setAction] = useState('')
  const [outcome, setOutcome] = useState('')
  const request = useRequest(load)
  const { run } = request
  const refresh = useCallback(() => run(page, action, outcome), [run, page, action, outcome])

  // Wait for a pause in typing before asking the server.
  useEffect(() => {
    const timer = setTimeout(refresh, 300)
    return () => clearTimeout(timer)
  }, [refresh])

  const cell = 'px-3 py-2.5'
  return (
    <Page title="Audit Log" intro="Who did what, what the AI cost, and whether the server is healthy.">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="audit-action" className="block text-sm font-medium text-neutral-200">Action</label>
          <input id="audit-action" value={action} onChange={(e) => { setPage(0); setAction(e.target.value) }} placeholder="review.create" className="field mt-1.5 w-56" />
        </div>
        <div>
          <label htmlFor="audit-outcome" className="block text-sm font-medium text-neutral-200">Outcome</label>
          <select id="audit-outcome" value={outcome} onChange={(e) => { setPage(0); setOutcome(e.target.value) }} className="field mt-1.5 w-40">
            <option value="">Any</option><option value="success">Success</option><option value="failure">Failure</option><option value="error">Error</option>
          </select>
        </div>
        <button onClick={refresh} disabled={request.busy} className="btn-secondary">Refresh</button>
      </div>

      <Result request={request} label="Loading the log">
        {({ entries, cost, cache, health }) => (
          <>
            <Facts items={[
              ['AI cost, last 30 days', `$${cost.total_usd.toFixed(2)}`],
              ['Answers reused', `${(cache.hit_ratio * 100).toFixed(0)}%`],
              ['Server', health?.status],
              ['Database', health?.checks?.database?.status],
            ]} />
            <Section title="Events">
              {entries.length === 0 ? <p className="text-sm text-neutral-400">{page || action || outcome ? 'Nothing matches.' : 'Nothing logged yet.'}</p> : (
                <div className="overflow-x-auto rounded-xl border border-neutral-800">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-neutral-900 text-neutral-300">
                      <tr>{['Time', 'Who', 'Action', 'On', 'Outcome'].map((h) => <th key={h} className={`${cell} font-medium`}>{h}</th>)}<th className={`${cell} text-right font-medium`}>Cost</th></tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800">
                      {entries.map((entry) => (
                        <tr key={entry.id}>
                          <td className={`${cell} whitespace-nowrap text-neutral-300`}>{new Date(entry.created_at).toLocaleString()}</td>
                          <td className={`${cell} max-w-[12rem] truncate`} title={entry.actor_subject}>{entry.actor_subject}</td>
                          <td className={cell}>{entry.action}</td>
                          <td className={`${cell} max-w-[14rem] truncate text-neutral-300`} title={entry.resource_id}>{entry.resource_type} {entry.resource_id}</td>
                          <td className={cell}><span className={OUTCOMES[entry.outcome] ?? 'badge bg-neutral-800'}>{entry.outcome}</span></td>
                          <td className={`${cell} text-right text-neutral-300`}>{entry.cost_usd ? `$${entry.cost_usd.toFixed(4)}` : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="mt-4 flex items-center gap-3">
                <button disabled={page === 0} onClick={() => setPage(page - 1)} className="btn-secondary">Previous</button>
                <span className="text-sm text-neutral-300">Page {page + 1}</span>
                <button disabled={entries.length < PAGE_SIZE} onClick={() => setPage(page + 1)} className="btn-secondary">Next</button>
              </div>
            </Section>
            {cost.top_actors.length > 0 && <Section title="Highest cost"><Facts items={cost.top_actors.map((a) => [a.actor_subject, `$${a.total_usd.toFixed(4)}`])} /></Section>}
          </>
        )}
      </Result>
    </Page>
  )
}
