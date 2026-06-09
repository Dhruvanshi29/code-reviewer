import { useEffect, useState } from 'react'
import { Activity, ShieldCheck, Zap, HeartPulse, Clock, GitBranch } from 'lucide-react'

export default function RepositoryHealthDashboard() {
  const [loading, setLoading] = useState(true)
  const [health, setHealth] = useState<any>(null)

  useEffect(() => {
    // Simulate API fetch
    setTimeout(() => {
      setHealth({
        security_score: 8.5,
        architecture_score: 7.2,
        performance_score: 8.0,
        maintainability_score: 6.5,
        complexity_score: 7.0,
        dependency_risk_score: 6.8,
        technical_debt_score: 7.5,
        engineering_health_score: 7.3,
        historical_trend: "Improving slightly over the last 30 days due to refactoring."
      })
      setLoading(false)
    }, 1500)
  }, [])

  const MetricCard = ({ title, score, icon, color }: { title: string, score: number, icon: any, color: string }) => (
    <div className="bg-neutral-900/50 border border-neutral-800 p-6 rounded-2xl flex flex-col items-center text-center group hover:bg-neutral-900 transition-colors">
      <div className={`p-4 rounded-full mb-4 bg-neutral-950 border border-neutral-800 text-${color}-400 group-hover:scale-110 transition-transform shadow-lg shadow-${color}-900/20`}>
        {icon}
      </div>
      <h3 className="text-neutral-400 text-sm uppercase tracking-wider font-semibold mb-2">{title}</h3>
      <div className="text-4xl font-extrabold text-white flex items-baseline gap-1">
        {score.toFixed(1)} <span className="text-sm font-normal text-neutral-500">/ 10</span>
      </div>
    </div>
  )

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Activity className="w-12 h-12 text-emerald-500 animate-pulse" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex items-center gap-4 border-b border-neutral-800 pb-6">
          <div className="p-3 bg-emerald-500/10 rounded-xl">
            <HeartPulse className="w-8 h-8 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-white tracking-tight">Repository Health</h1>
            <p className="text-neutral-400 mt-1">Global engineering scores and maintainability metrics.</p>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-4 bg-gradient-to-br from-emerald-900/20 to-neutral-900 border border-emerald-500/20 rounded-3xl p-8 flex items-center justify-between">
             <div>
               <h2 className="text-neutral-400 uppercase tracking-widest font-semibold text-sm mb-2">Overall Engineering Health</h2>
               <div className="text-7xl font-black text-white">{health.engineering_health_score.toFixed(1)}</div>
               <p className="text-emerald-400 mt-4 flex items-center gap-2">
                 <Activity className="w-5 h-5" />
                 {health.historical_trend}
               </p>
             </div>
             <div className="hidden md:flex gap-4">
                <div className="w-24 h-24 rounded-full border-8 border-emerald-500/20 border-t-emerald-400 flex items-center justify-center text-xl font-bold">
                  {(health.engineering_health_score * 10).toFixed(0)}%
                </div>
             </div>
          </div>

          <MetricCard title="Security" score={health.security_score} icon={<ShieldCheck className="w-6 h-6" />} color="emerald" />
          <MetricCard title="Architecture" score={health.architecture_score} icon={<GitBranch className="w-6 h-6" />} color="indigo" />
          <MetricCard title="Performance" score={health.performance_score} icon={<Zap className="w-6 h-6" />} color="yellow" />
          <MetricCard title="Maintainability" score={health.maintainability_score} icon={<Clock className="w-6 h-6" />} color="blue" />
        </div>
      </div>
    </div>
  )
}
