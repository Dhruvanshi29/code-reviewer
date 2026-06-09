import { useEffect, useState } from 'react'
import { LayoutDashboard, Milestone, Layers, ShieldCheck } from 'lucide-react'
import { getMigrationPlan } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

export default function MigrationPlanner() {
  const [loading, setLoading] = useState(true)
  const [migration, setMigration] = useState<any>(null)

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
    <div className="p-8 h-full overflow-y-auto">
      <div className="mb-8 border-b border-neutral-800 pb-6">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-500 bg-clip-text text-transparent flex items-center gap-3">
          <LayoutDashboard className="w-8 h-8 text-indigo-400" />
          AI Migration Planner
        </h1>
        <p className="text-neutral-400 mt-2">Structured architectural transition roadmaps.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-xl font-semibold text-neutral-200 mb-4 flex items-center gap-2">
            <Milestone className="w-6 h-6 text-indigo-400" /> Phased Execution
          </h2>
          <div className="space-y-4">
            {migration?.migration_phases.map((phase: any, idx: number) => (
              <div key={idx} className="bg-neutral-900/50 border border-neutral-800 p-5 rounded-xl flex gap-4 hover:border-indigo-500/50 transition-colors">
                <div className="flex-shrink-0 w-12 h-12 bg-indigo-500/10 text-indigo-400 rounded-full flex items-center justify-center text-xl font-bold border border-indigo-500/20">
                  {phase.phase_number}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-neutral-200">{phase.name}</h3>
                  <p className="text-neutral-400 mt-1">{phase.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-neutral-900/40 border border-rose-900/30 rounded-xl p-6 backdrop-blur-sm">
            <h3 className="text-lg font-semibold text-rose-400 flex items-center gap-2 mb-3">
              <ShieldCheck className="w-5 h-5" /> Risk Assessment
            </h3>
            <p className="text-neutral-300 text-sm leading-relaxed">{migration?.risk_assessment}</p>
          </div>
          <div className="bg-neutral-900/40 border border-blue-900/30 rounded-xl p-6 backdrop-blur-sm">
            <h3 className="text-lg font-semibold text-blue-400 flex items-center gap-2 mb-3">
              <Layers className="w-5 h-5" /> Effort Estimation
            </h3>
            <p className="text-neutral-300 text-sm leading-relaxed">{migration?.effort_estimation}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
