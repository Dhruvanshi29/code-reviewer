import { useMemo, useState } from 'react'
import { Activity, AlertTriangle, FileWarning, Shield, TerminalSquare } from 'lucide-react'

import { API_BASE_URL, runSecurityScan, type CommonFinding, type JobStatusResponse, type SecurityScanResponse } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

function FindingCard({ finding }: { finding: CommonFinding }) {
  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-neutral-500">{finding.type}</p>
          <h3 className="mt-1 text-lg font-semibold text-white">{finding.title}</h3>
          <p className="mt-2 text-sm text-neutral-300">{finding.summary}</p>
        </div>
        <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase text-amber-300">
          {finding.severity}
        </span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl bg-black/30 p-3">
          <p className="text-xs text-neutral-500">Evidence</p>
          <p className="mt-1 text-sm text-neutral-200">{finding.file_path}{finding.line_start ? `:${finding.line_start}` : ''}</p>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs text-neutral-400">{finding.snippet || 'No snippet available.'}</pre>
        </div>
        <div className="rounded-xl bg-black/30 p-3">
          <p className="text-xs text-neutral-500">Reasoning</p>
          <p className="mt-1 text-sm text-neutral-300">{finding.reasoning}</p>
          <p className="mt-3 text-xs text-neutral-500">Suggested fix</p>
          <p className="mt-1 text-sm text-emerald-300">{finding.suggested_fix}</p>
        </div>
      </div>
    </div>
  )
}

export default function SecurityCommandCenter() {
  const files = useReviewStore((state) => state.files)
  const [scan, setScan] = useState<SecurityScanResponse | null>(null)
  const [job, setJob] = useState<JobStatusResponse | null>(null)
  const [running, setRunning] = useState(false)
  const findings = scan?.findings ?? []

  const stats = useMemo(() => scan?.overview ?? null, [scan])

  const startScan = async () => {
    setRunning(true)
    setScan(null)
    const response = await runSecurityScan(files, [], true)
    if ('job_type' in response) {
      setJob(response)
      const stream = new EventSource(`${API_BASE_URL}/platform/jobs/${response.id}/stream`)
      stream.onmessage = (event) => {
        if (event.data === '[DONE]') {
          stream.close()
          setRunning(false)
          return
        }
        const payload = JSON.parse(event.data) as JobStatusResponse
        setJob(payload)
        if (payload.status === 'completed' && payload.result?.scan) {
          setScan(payload.result.scan as SecurityScanResponse)
          setRunning(false)
          stream.close()
        }
        if (payload.status === 'failed') {
          setRunning(false)
          stream.close()
        }
      }
      stream.onerror = () => {
        setRunning(false)
        stream.close()
      }
      return
    }
    setScan(response)
    setRunning(false)
  }

  return (
    <div className="min-h-screen bg-[#081019] px-4 md:px-6 py-6 md:py-8 text-neutral-100">
      <div className="mx-auto max-w-7xl space-y-6 md:space-y-8">
        <header className="rounded-2xl md:rounded-[28px] border border-cyan-500/20 bg-[radial-gradient(circle_at_top_left,_rgba(34,211,238,0.18),_transparent_45%),linear-gradient(180deg,_rgba(10,16,28,0.96),_rgba(8,12,20,0.96))] p-4 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 md:gap-4">
            <div>
              <p className="text-xs md:text-sm uppercase tracking-[0.24em] text-cyan-300/80">Phase 2</p>
              <h1 className="mt-2 text-2xl md:text-4xl font-black text-white">Security Command Center</h1>
              <p className="mt-3 max-w-3xl text-xs md:text-sm leading-5 md:leading-6 text-neutral-300">
                Runs evidence-backed secret, dependency, IaC, container, license, SBOM, and prompt-injection checks. Async scans stream live status updates from the backend job runner.
              </p>
            </div>
            <button onClick={startScan} disabled={running} className="rounded-xl md:rounded-2xl bg-cyan-400 px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-bold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60">
              {running ? 'Scanning...' : 'Run Security Scan'}
            </button>
          </div>
        </header>

        <section className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3 md:p-5">
            <Shield className="h-5 w-5 md:h-6 md:w-6 text-cyan-300" />
            <p className="mt-3 md:mt-4 text-xs uppercase tracking-[0.24em] text-neutral-500">Files in Scope</p>
            <p className="mt-2 text-2xl md:text-3xl font-bold text-white">{files.length}</p>
          </div>
          <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3 md:p-5">
            <FileWarning className="h-5 w-5 md:h-6 md:w-6 text-amber-300" />
            <p className="mt-3 md:mt-4 text-xs uppercase tracking-[0.24em] text-neutral-500">Findings</p>
            <p className="mt-2 text-2xl md:text-3xl font-bold text-white">{stats?.total_findings ?? 0}</p>
          </div>
          <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3 md:p-5">
            <AlertTriangle className="h-5 w-5 md:h-6 md:w-6 text-rose-300" />
            <p className="mt-3 md:mt-4 text-xs uppercase tracking-[0.24em] text-neutral-500">Critical + High</p>
            <p className="mt-2 text-2xl md:text-3xl font-bold text-white">{(stats?.critical ?? 0) + (stats?.high ?? 0)}</p>
          </div>
          <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3 md:p-5">
            <Activity className="h-5 w-5 md:h-6 md:w-6 text-emerald-300" />
            <p className="mt-3 md:mt-4 text-xs uppercase tracking-[0.24em] text-neutral-500">Changed Files</p>
            <p className="mt-2 text-2xl md:text-3xl font-bold text-white">{stats?.changed_files.length ?? 0}</p>
          </div>
        </section>

        {job && (
          <section className="rounded-xl md:rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-3 md:p-5">
            <div className="flex items-center gap-2 md:gap-3">
              <TerminalSquare className="h-4 w-4 md:h-5 md:w-5 text-cyan-300" />
              <div>
                <p className="text-xs md:text-sm font-semibold text-white">Job Status: {job.status}</p>
                <p className="text-xs text-cyan-100/70">{job.message}</p>
              </div>
            </div>
            <div className="mt-3 md:mt-4 h-1.5 md:h-2 overflow-hidden rounded-full bg-neutral-900">
              <div className="h-full rounded-full bg-cyan-400 transition-all" style={{ width: `${Math.round(job.progress * 100)}%` }} />
            </div>
          </section>
        )}

        <section className="space-y-3 md:space-y-4">
          {findings.length === 0 ? (
            <div className="rounded-xl md:rounded-2xl border border-dashed border-neutral-700 bg-neutral-900/40 p-6 md:p-8 text-center text-neutral-400 text-sm md:text-base">
              Upload files in the main app or import a repository, then run the security scan to populate the command center.
            </div>
          ) : (
            findings.map((finding) => <FindingCard key={finding.id} finding={finding} />)
          )}
        </section>
      </div>
    </div>
  )
}
