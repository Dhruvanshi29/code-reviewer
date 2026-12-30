import { getTechnicalDebt, type TechnicalDebt } from '../api/reviewApi'
import { AnalysisLoading } from '../components/AnalysisShell'
import { useAnalysis } from '../hooks/useAnalysis'

const SCORES: Array<[keyof Omit<TechnicalDebt, 'top_issues'>, string]> = [
  ['overall_health_score', 'Overall health'],
  ['maintainability_score', 'Maintainability'],
  ['code_quality_score', 'Code quality'],
  ['complexity_score', 'Complexity'],
  ['testability_score', 'Testability'],
  ['security_score', 'Security'],
]

const scoreColor = (score: number) =>
  score >= 7.5 ? 'text-emerald-400' : score >= 5 ? 'text-amber-400' : 'text-red-400'

export default function ExecutiveDashboard() {
  const debt = useAnalysis(getTechnicalDebt)

  return (
    <div className="p-4 text-white md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold md:text-3xl">Health scores</h1>
          <p className="mt-1 text-sm text-neutral-400">Estimated by the AI from your files. 10 is best.</p>
        </header>

        {!debt ? <AnalysisLoading label="Scoring your project…" /> : (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {SCORES.map(([key, label]) => (
                <div key={key} className="rounded-xl border border-neutral-800 bg-neutral-900 p-4 text-center md:p-6">
                  <h2 className="text-sm font-semibold text-neutral-400 md:text-base">{label}</h2>
                  <p className={`mt-2 text-3xl font-bold tabular-nums md:text-5xl ${scoreColor(debt[key])}`}>{debt[key].toFixed(1)}</p>
                </div>
              ))}
            </div>
            <section className="rounded-xl border border-neutral-800 bg-neutral-900 p-4 md:p-6">
              <h2 className="mb-3 text-lg font-semibold text-orange-400 md:text-xl">Top technical debt</h2>
              {debt.top_issues.length ? (
                <ol className="list-inside list-decimal space-y-2 text-sm text-neutral-300 md:text-base">
                  {debt.top_issues.map((issue) => <li key={issue}>{issue}</li>)}
                </ol>
              ) : <p className="text-sm text-neutral-400">None found.</p>}
            </section>
          </>
        )}
      </div>
    </div>
  )
}
