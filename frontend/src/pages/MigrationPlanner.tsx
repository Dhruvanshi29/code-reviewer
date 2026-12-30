import { useState, type FormEvent } from 'react'
import { LayoutDashboard, Milestone, Layers, ShieldCheck } from 'lucide-react'
import { getMigrationPlan } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

interface MigrationPhase {
  phase_number: number
  name: string
  description: string
  duration?: string
}

interface MigrationPlanData {
  goal?: string
  migration_phases: MigrationPhase[]
  breaking_changes?: string[]
  risk_level?: string
  risk_assessment?: string
  effort_estimation?: string
}

export default function MigrationPlanner() {
  const files = useReviewStore((s) => s.files)
  const [goal, setGoal] = useState('')
  const [loading, setLoading] = useState(false)
  const [migration, setMigration] = useState<MigrationPlanData | null>(null)

  const plan = (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMigration(null)
    getMigrationPlan(goal.trim(), files)
      .then(setMigration)
      .catch(() => undefined) // AnalysisShell shows the error
      .finally(() => setLoading(false))
  }

  return (
    <div className="p-4 md:p-8 h-full overflow-y-auto">
      <div className="mb-6 md:mb-8 border-b border-neutral-800 pb-4 md:pb-6">
        <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-500 bg-clip-text text-transparent flex items-center gap-2 md:gap-3">
          <LayoutDashboard className="w-6 h-6 md:w-8 md:h-8 text-indigo-400" />
          AI Migration Planner
        </h1>
        <p className="text-xs md:text-sm text-neutral-400 mt-2">Describe a migration and get a step-by-step plan for the files you loaded.</p>
      </div>

      <form onSubmit={plan} className="mb-6 flex flex-col gap-3 sm:flex-row md:mb-8">
        <input
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          maxLength={500}
          aria-label="Migration goal"
          placeholder="e.g. Move from Flask to FastAPI"
          className="min-w-0 flex-1 rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-3 text-sm text-white focus:border-indigo-500/60 focus:outline-none focus:ring-1 focus:ring-indigo-500/60"
        />
        <button
          type="submit"
          disabled={loading || !goal.trim()}
          className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
        >
          {loading ? 'Planning…' : 'Plan migration'}
        </button>
      </form>

      {migration && <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 mb-6 md:mb-8">
        <div className="lg:col-span-2 space-y-4 md:space-y-6">
          <h2 className="text-lg md:text-xl font-semibold text-neutral-200 mb-3 md:mb-4 flex items-center gap-2">
            <Milestone className="w-5 h-5 md:w-6 md:h-6 text-indigo-400" /> Phased Execution
          </h2>
          <div className="space-y-3 md:space-y-4">
            {migration.migration_phases.map((phase, idx: number) => (
              <div key={idx} className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-5 rounded-xl flex gap-3 md:gap-4 hover:border-indigo-500/50 transition-colors">
                <div className="flex-shrink-0 w-10 h-10 md:w-12 md:h-12 bg-indigo-500/10 text-indigo-400 rounded-full flex items-center justify-center text-lg md:text-xl font-bold border border-indigo-500/20">
                  {phase.phase_number}
                </div>
                <div>
                  <h3 className="text-base md:text-lg font-semibold text-neutral-200">{phase.name}</h3>
                  <p className="text-neutral-400 mt-1 text-xs md:text-sm">{phase.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 md:space-y-6">
          <div className="bg-neutral-900/40 border border-rose-900/30 rounded-xl p-4 md:p-6 backdrop-blur-sm">
            <h3 className="text-base md:text-lg font-semibold text-rose-400 flex items-center gap-2 mb-2 md:mb-3">
              <ShieldCheck className="w-4 h-4 md:w-5 md:h-5" /> Risk Assessment
            </h3>
            <p className="text-neutral-300 text-xs md:text-sm leading-relaxed">{migration.risk_assessment}</p>
          </div>
          <div className="bg-neutral-900/40 border border-blue-900/30 rounded-xl p-4 md:p-6 backdrop-blur-sm">
            <h3 className="text-base md:text-lg font-semibold text-blue-400 flex items-center gap-2 mb-2 md:mb-3">
              <Layers className="w-4 h-4 md:w-5 md:h-5" /> Effort Estimation
            </h3>
            <p className="text-neutral-300 text-xs md:text-sm leading-relaxed">{migration.effort_estimation}</p>
          </div>
        </div>
      </div>}
    </div>
  )
}
