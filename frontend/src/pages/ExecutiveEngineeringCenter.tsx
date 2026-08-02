import { useEffect, useState } from 'react'
import { Activity, LayoutDashboard, BrainCircuit, LineChart, Target, Zap, Shield, Scale, Workflow } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function ExecutiveEngineeringCenter() {
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setTimeout(() => {
      setLoading(false)
    }, 1500)
  }, [])

  const cards = [
    { title: "Engineering Timeline", path: "/timeline", icon: <LineChart className="w-8 h-8" />, desc: "Historical evolution of repository health.", color: "text-blue-400" },
    { title: "Risk Heatmap", path: "/heatmap", icon: <Target className="w-8 h-8" />, desc: "Visualize critical risk files across the codebase.", color: "text-rose-400" },
    { title: "Onboarding Assistant", path: "/onboarding", icon: <BrainCircuit className="w-8 h-8" />, desc: "Generate Day 1-3 learning plans.", color: "text-emerald-400" },
    { title: "Migration Planner", path: "/migration", icon: <LayoutDashboard className="w-8 h-8" />, desc: "Plan and estimate architectural migrations.", color: "text-indigo-400" },
    { title: "Security Command Center", path: "/security-center", icon: <Shield className="w-8 h-8" />, desc: "Run security scans, stream job updates, and inspect evidence-backed findings.", color: "text-amber-400" },
    { title: "Policy Studio", path: "/policy-studio", icon: <Scale className="w-8 h-8" />, desc: "Define security policy rules and evaluate them against current findings.", color: "text-cyan-400" },
    { title: "Workflow Monitor", path: "/workflow-monitor", icon: <Workflow className="w-8 h-8" />, desc: "Open workflow monitoring and jump into PR swarm, autofix approval, and release readiness flows.", color: "text-fuchsia-400" },
  ]

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <div className="text-center animate-pulse">
          <Activity className="w-12 h-12 text-blue-500 mx-auto mb-4 animate-spin" />
          <h2 className="text-xl font-semibold text-neutral-300">Loading Executive Center...</h2>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 md:p-8 h-full overflow-y-auto">
      <div className="mb-6 md:mb-8 border-b border-neutral-800 pb-4 md:pb-6">
        <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent flex items-center gap-2 md:gap-3">
          <Zap className="w-6 h-6 md:w-8 md:h-8 text-blue-400" />
          Executive Engineering Center
        </h1>
        <p className="text-xs md:text-sm text-neutral-400 mt-2 max-w-3xl">
          High-level V2 intelligence platform combining historical memory, cost estimations, and architectural risk.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        {cards.map((card, idx) => (
          <Link
            key={idx}
            to={card.path}
            className="group block bg-neutral-900/40 border border-neutral-800/60 rounded-xl p-4 md:p-6 hover:bg-neutral-800/50 hover:border-neutral-700 transition-all duration-300 backdrop-blur-sm"
          >
            <div className="flex items-start gap-3 md:gap-4">
              <div className={`p-3 md:p-4 rounded-xl bg-neutral-950/50 border border-neutral-800 ${card.color} group-hover:scale-110 transition-transform duration-300 shadow-lg`}>
                {card.icon}
              </div>
              <div>
                <h3 className="text-base md:text-xl font-semibold text-neutral-200 group-hover:text-white transition-colors">{card.title}</h3>
                <p className="text-neutral-400 mt-2 leading-relaxed text-xs md:text-sm">{card.desc}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
