import { useEffect, useState } from 'react'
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
  const [loading, setLoading] = useState(true)
  const [migration, setMigration] = useState<MigrationPlanData | null>(null)

  const { files } = useReviewStore()

  useEffect(() => {
    getMigrationPlan("Migrate to Modern Stack", files)
      .then(data => {
        setMigration(data)
        setLoading(false)
      })
      .catch(err => {
        console.error(err)
        setLoading(false)
      })
  }, [files])

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <div className="text-center animate-pulse">
          <LayoutDashboard className="w-12 h-12 text-indigo-500 mx-auto mb-4 animate-spin-slow" />
          <h2 className="text-xl font-semibold text-neutral-300">Generating Migration Strategy...</h2>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 md:p-8 h-full overflow-y-auto">
      <div className="mb-6 md:mb-8 border-b border-neutral-800 pb-4 md:pb-6">
        <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-500 bg-clip-text text-transparent flex items-center gap-2 md:gap-3">
          <LayoutDashboard className="w-6 h-6 md:w-8 md:h-8 text-indigo-400" />
          AI Migration Planner
        </h1>
        <p className="text-xs md:text-sm text-neutral-400 mt-2">Structured architectural transition roadmaps.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 mb-6 md:mb-8">
        <div className="lg:col-span-2 space-y-4 md:space-y-6">
          <h2 className="text-lg md:text-xl font-semibold text-neutral-200 mb-3 md:mb-4 flex items-center gap-2">
            <Milestone className="w-5 h-5 md:w-6 md:h-6 text-indigo-400" /> Phased Execution
          </h2>
          <div className="space-y-3 md:space-y-4">
            {migration?.migration_phases.map((phase, idx: number) => (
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
            <p className="text-neutral-300 text-xs md:text-sm leading-relaxed">{migration?.risk_assessment}</p>
          </div>
          <div className="bg-neutral-900/40 border border-blue-900/30 rounded-xl p-4 md:p-6 backdrop-blur-sm">
            <h3 className="text-base md:text-lg font-semibold text-blue-400 flex items-center gap-2 mb-2 md:mb-3">
              <Layers className="w-4 h-4 md:w-5 md:h-5" /> Effort Estimation
            </h3>
            <p className="text-neutral-300 text-xs md:text-sm leading-relaxed">{migration?.effort_estimation}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
