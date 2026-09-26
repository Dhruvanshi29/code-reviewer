import { useEffect, useState } from 'react'
import { Activity, ShieldCheck, Zap, HeartPulse, Clock, GitBranch } from 'lucide-react'
import { useReviewStore } from '../store/reviewStore'
import { getRepositoryHealth } from '../api/reviewApi'

interface HealthData {
  security_score: number
  architecture_score: number
  performance_score: number
  maintainability_score: number
  complexity_score: number
  dependency_risk_score: number
  technical_debt_score: number
  engineering_health_score: number
  historical_trend: string
}

interface MetricCardProps {
  title: string
  score: number
  icon: React.ReactNode
  tone: string
}

function MetricCard({ title, score, icon, tone }: MetricCardProps) {
  return (
    <div className="bg-neutral-900/50 border border-neutral-800 p-6 rounded-2xl flex flex-col items-center text-center group hover:bg-neutral-900 transition-colors">
      <div className={`p-4 rounded-full mb-4 bg-neutral-950 border border-neutral-800 group-hover:scale-110 transition-transform shadow-lg ${tone}`}>
        {icon}
      </div>
      <h3 className="text-neutral-400 text-sm uppercase tracking-wider font-semibold mb-2">{title}</h3>
      <div className="text-4xl font-extrabold text-white flex items-baseline gap-1">
        {score.toFixed(1)} <span className="text-sm font-normal text-neutral-500">/ 10</span>
      </div>
    </div>
  )
}

export default function RepositoryHealthDashboard() {
  const [loading, setLoading] = useState(true)
  const [health, setHealth] = useState<HealthData | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { files } = useReviewStore()

  useEffect(() => {
    if (files.length === 0) return
    let cancelled = false

    const fetchHealth = async () => {
      try {
        const data = await getRepositoryHealth(files) as HealthData
        if (!cancelled) {
          setHealth(data)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setHealth(null)
          setError(err instanceof Error ? err.message : 'Failed to fetch health data')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void fetchHealth()
    return () => { cancelled = true }
  }, [files])

  if (files.length === 0) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center p-6 text-center text-neutral-300">
        <div>
          <HeartPulse className="mx-auto mb-4 h-12 w-12 text-emerald-400" />
          <h1 className="text-2xl font-bold text-white">Repository Health</h1>
          <p className="mt-2 text-neutral-400">Import repository files in the reviewer to calculate real health scores.</p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Activity className="w-12 h-12 text-emerald-500 animate-pulse" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">
        <header className="flex items-center gap-3 md:gap-4 border-b border-neutral-800 pb-4 md:pb-6">
          <div className="p-2 md:p-3 bg-emerald-500/10 rounded-lg md:rounded-xl">
            <HeartPulse className="w-6 h-6 md:w-8 md:h-8 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Repository Health</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Global engineering scores and maintainability metrics.</p>
          </div>
        </header>

        {error && (
          <div className="bg-yellow-900/20 border border-yellow-500/30 p-3 md:p-4 rounded-lg md:rounded-xl text-yellow-400 text-xs md:text-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <div className="lg:col-span-4 bg-gradient-to-br from-emerald-900/20 to-neutral-900 border border-emerald-500/20 rounded-2xl md:rounded-3xl p-4 md:p-8 flex items-center justify-between flex-col md:flex-row">
             <div className="w-full md:w-auto">
               <h2 className="text-neutral-400 uppercase tracking-widest font-semibold text-xs md:text-sm mb-2">Overall Engineering Health</h2>
               <div className="text-5xl md:text-7xl font-black text-white">{health?.engineering_health_score.toFixed(1)}</div>
               <p className="text-emerald-400 mt-4 flex items-center gap-2 text-sm md:text-base">
                 <Activity className="w-4 h-4 md:w-5 md:h-5" />
                 {health?.historical_trend}
               </p>
             </div>
             <div className="hidden md:flex gap-4 mt-4 md:mt-0">
                <div className="w-20 h-20 md:w-24 md:h-24 rounded-full border-6 md:border-8 border-emerald-500/20 border-t-emerald-400 flex items-center justify-center text-lg md:text-xl font-bold">
                  {(health?.engineering_health_score || 0) * 10}%
                </div>
             </div>
          </div>

          <MetricCard title="Security" score={health?.security_score || 0} icon={<ShieldCheck className="w-5 h-5 md:w-6 md:h-6" />} tone="text-emerald-400 shadow-emerald-900/20" />
          <MetricCard title="Architecture" score={health?.architecture_score || 0} icon={<GitBranch className="w-5 h-5 md:w-6 md:h-6" />} tone="text-indigo-400 shadow-indigo-900/20" />
          <MetricCard title="Performance" score={health?.performance_score || 0} icon={<Zap className="w-5 h-5 md:w-6 md:h-6" />} tone="text-yellow-400 shadow-yellow-900/20" />
          <MetricCard title="Maintainability" score={health?.maintainability_score || 0} icon={<Clock className="w-5 h-5 md:w-6 md:h-6" />} tone="text-blue-400 shadow-blue-900/20" />
        </div>
      </div>
    </div>
  )
}
