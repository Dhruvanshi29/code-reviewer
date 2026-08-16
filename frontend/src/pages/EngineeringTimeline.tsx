import { useEffect, useState } from 'react'
import { LineChart, History, ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { getEngineeringTimeline } from '../api/reviewApi'

interface TimelineSnapshot {
  month: string
  health_score: number
  risk_score: number
  lines_of_code?: number
}

interface EngineeringTimelineData {
  evolution_summary: string
  snapshots: TimelineSnapshot[]
}

export default function EngineeringTimeline() {
  const [loading, setLoading] = useState(true)
  const [timeline, setTimeline] = useState<EngineeringTimelineData | null>(null)

  useEffect(() => {
    getEngineeringTimeline("https://github.com/current/repo")
      .then(data => {
        setTimeline(data)
        setLoading(false)
      })
      .catch(err => {
        console.error(err)
        setLoading(false)
      })
  }, [])

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <div className="text-center animate-pulse">
          <History className="w-12 h-12 text-blue-500 mx-auto mb-4 animate-spin-slow" />
          <h2 className="text-xl font-semibold text-neutral-300">Generating Evolution Timeline...</h2>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 md:p-8 h-full overflow-y-auto">
      <div className="mb-6 md:mb-8 border-b border-neutral-800 pb-4 md:pb-6">
        <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent flex items-center gap-2 md:gap-3">
          <LineChart className="w-6 h-6 md:w-8 md:h-8 text-cyan-400" />
          Engineering Timeline
        </h1>
        <p className="text-xs md:text-sm text-neutral-400 mt-2">{timeline?.evolution_summary}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
        {timeline?.snapshots.map((snap, idx: number) => (
          <div key={idx} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-3 md:p-6 relative overflow-hidden group hover:border-cyan-500/50 transition-colors">
            <div className="absolute -right-3 md:-right-4 -top-3 md:-top-4 w-16 h-16 md:w-24 md:h-24 bg-cyan-500/10 rounded-full blur-xl md:blur-2xl group-hover:bg-cyan-500/20 transition-all"></div>
            <h3 className="text-base md:text-lg font-semibold text-neutral-300 mb-3 md:mb-4">{snap.month}</h3>
            <div className="space-y-2 md:space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs md:text-sm text-neutral-500">Health Score</span>
                <span className="flex items-center text-emerald-400 font-mono text-xs md:text-sm">
                  {snap.health_score} <ArrowUpRight className="w-3 h-3 md:w-4 md:h-4 ml-1" />
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs md:text-sm text-neutral-500">Risk Score</span>
                <span className="flex items-center text-rose-400 font-mono text-xs md:text-sm">
                  {snap.risk_score} <ArrowDownRight className="w-3 h-3 md:w-4 md:h-4 ml-1" />
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
