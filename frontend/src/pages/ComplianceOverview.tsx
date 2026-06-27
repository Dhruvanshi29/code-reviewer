import { useEffect, useState } from 'react'
import { FileStack, ShieldCheck, Siren, Sparkles } from 'lucide-react'

import { getSecurityOverview, type SecurityScanResponse } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

export default function ComplianceOverview() {
  const files = useReviewStore((state) => state.files)
  const [overview, setOverview] = useState<SecurityScanResponse | null>(null)

  useEffect(() => {
    getSecurityOverview(files).then(setOverview).catch(() => setOverview(null))
  }, [files])

  const cards = [
    { label: 'Total Findings', value: overview?.overview.total_findings ?? 0, icon: <Siren className="h-6 w-6 text-rose-300" /> },
    { label: 'Policy Failures', value: overview?.overview.policy_failures ?? 0, icon: <ShieldCheck className="h-6 w-6 text-amber-300" /> },
    { label: 'SBOM Components', value: overview?.sbom?.components?.length ?? 0, icon: <FileStack className="h-6 w-6 text-cyan-300" /> },
    { label: 'Redactions Applied', value: Object.values(overview?.redaction_summary ?? {}).reduce((sum, count) => sum + count, 0), icon: <Sparkles className="h-6 w-6 text-emerald-300" /> },
  ]

  return (
    <div className="min-h-screen bg-[#11151e] px-6 py-8 text-neutral-100">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="rounded-[30px] border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 to-transparent p-8">
          <p className="text-sm uppercase tracking-[0.28em] text-emerald-300">Compliance Overview</p>
          <h1 className="mt-3 text-4xl font-black text-white">Security Posture Snapshot</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-300">
            Consolidated view of current security findings, SBOM coverage, and policy outcomes using the shared evidence-based finding foundation.
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-4">
          {cards.map((card) => (
            <div key={card.label} className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5">
              {card.icon}
              <p className="mt-4 text-xs uppercase tracking-[0.24em] text-neutral-500">{card.label}</p>
              <p className="mt-2 text-3xl font-bold text-white">{card.value}</p>
            </div>
          ))}
        </section>

        <section className="rounded-[30px] border border-neutral-800 bg-neutral-900/60 p-6">
          <h2 className="text-xl font-bold text-white">Scans Included</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {(overview?.overview.scans_run ?? []).map((scan) => (
              <span key={scan} className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-semibold uppercase text-emerald-200">
                {scan}
              </span>
            ))}
          </div>
          <p className="mt-4 text-sm text-neutral-400">
            Cached snapshot: {overview?.overview.cached ? 'yes' : 'no'} • Changed files: {(overview?.overview.changed_files ?? []).join(', ') || 'none detected'}
          </p>
        </section>
      </div>
    </div>
  )
}
