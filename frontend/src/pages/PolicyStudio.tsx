import { useState } from 'react'
import { Scale, ShieldAlert } from 'lucide-react'

import { evaluatePolicies, type PolicyEvaluationResult, type SecurityPolicy } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

const DEFAULT_POLICY = JSON.stringify([
  {
    name: 'Block High Risk',
    description: 'Disallow high and critical findings from clearing the gate.',
    rules: [
      { rule_type: 'max_severity', value: 'medium' },
      { rule_type: 'blocked_tag', value: 'secret' },
    ],
  },
], null, 2)

export default function PolicyStudio() {
  const files = useReviewStore((state) => state.files)
  const [policyJson, setPolicyJson] = useState(DEFAULT_POLICY)
  const [results, setResults] = useState<PolicyEvaluationResult[]>([])
  const [error, setError] = useState<string | null>(null)

  const runEvaluation = async () => {
    try {
      setError(null)
      const policies = JSON.parse(policyJson) as SecurityPolicy[]
      const response = await evaluatePolicies(files, policies)
      setResults(response)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid policy payload')
    }
  }

  return (
    <div className="min-h-screen bg-[#100d18] px-4 md:px-6 py-6 md:py-8 text-neutral-100">
      <div className="mx-auto grid max-w-7xl gap-4 md:gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl md:rounded-[28px] border border-fuchsia-500/20 bg-neutral-950/80 p-4 md:p-8">
          <div className="flex items-center gap-2 md:gap-3">
            <Scale className="h-6 w-6 md:h-7 md:w-7 text-fuchsia-300" />
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-white">Policy Studio</h1>
              <p className="mt-1 text-xs md:text-sm text-neutral-400">Write lightweight security policy rules and evaluate them against the current repository snapshot.</p>
            </div>
          </div>
          <textarea
            value={policyJson}
            onChange={(event) => setPolicyJson(event.target.value)}
            className="mt-4 md:mt-6 h-48 md:h-[420px] w-full rounded-xl md:rounded-2xl border border-neutral-800 bg-black/30 p-3 md:p-4 font-mono text-xs md:text-sm text-neutral-200 outline-none"
          />
          <div className="mt-3 md:mt-4 flex items-center justify-between flex-col md:flex-row gap-3">
            <p className="text-xs text-neutral-500">Current file scope: {files.length} files</p>
            <button onClick={runEvaluation} className="rounded-xl md:rounded-2xl bg-fuchsia-400 px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-bold text-slate-950 transition hover:bg-fuchsia-300">
              Evaluate Policies
            </button>
          </div>
          {error && <p className="mt-3 text-xs md:text-sm text-rose-300">{error}</p>}
        </section>

        <section className="space-y-3 md:space-y-4">
          {results.length === 0 ? (
            <div className="rounded-2xl md:rounded-[28px] border border-dashed border-neutral-700 bg-neutral-950/70 p-6 md:p-8 text-center text-neutral-400 text-sm md:text-base">
              Policy results will appear here after evaluation.
            </div>
          ) : (
            results.map((result) => (
              <div key={result.id} className="rounded-2xl md:rounded-[28px] border border-neutral-800 bg-neutral-950/70 p-4 md:p-6">
                <div className="flex items-start justify-between gap-3 md:gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.28em] text-neutral-500">Policy</p>
                    <h2 className="mt-2 text-lg md:text-xl font-bold text-white">{result.policy_name}</h2>
                    <p className="mt-2 text-xs md:text-sm text-neutral-400">{result.summary}</p>
                  </div>
                  <ShieldAlert className={`h-5 w-5 md:h-6 md:w-6 ${result.passed ? 'text-emerald-300' : 'text-rose-300'}`} />
                </div>
                <div className="mt-3 md:mt-4 space-y-2 md:space-y-3">
                  {result.violations.length === 0 ? (
                    <p className="text-xs md:text-sm text-emerald-300">No violations detected.</p>
                  ) : (
                    result.violations.map((violation, index: number) => (
                      <div key={`${result.id}-${index}`} className="rounded-xl md:rounded-2xl bg-black/30 p-3 md:p-4 text-xs md:text-sm text-neutral-300">
                        <p className="font-semibold text-white">{violation.rule_type}</p>
                        <p className="mt-1">{violation.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  )
}
