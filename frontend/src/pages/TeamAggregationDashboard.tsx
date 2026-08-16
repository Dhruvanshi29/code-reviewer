import { useEffect, useState, useMemo } from 'react'
import { Users, AlertTriangle, Activity, CheckCircle } from 'lucide-react'
import { aggregateByTeam, type TeamAggregationData } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

export default function TeamAggregationDashboard() {
  const { files } = useReviewStore()
  const [loading, setLoading] = useState(files.length > 0)
  const [teamData, setTeamData] = useState<TeamAggregationData | null>(null)

  // Default team mapping for demo / analysis
  const teamMapping = useMemo<Record<string, string>>(() => {
    const mapping: Record<string, string> = {}
    files.forEach(file => {
      if (file.name.includes('payment') || file.name.includes('invoice') || file.name.includes('billing')) {
        mapping[file.name] = 'Payment Team'
      } else if (file.name.includes('auth') || file.name.includes('jwt') || file.name.includes('user')) {
        mapping[file.name] = 'Auth Team'
      } else if (file.name.includes('database') || file.name.includes('utils') || file.name.includes('config')) {
        mapping[file.name] = 'Core Team'
      } else {
        mapping[file.name] = 'Platform Team'
      }
    })
    return mapping
  }, [files])

  useEffect(() => {
    if (files.length === 0) return

    let isMounted = true
    aggregateByTeam(files, teamMapping)
      .then(data => {
        if (isMounted) setTeamData(data)
      })
      .catch(err => console.error(err))
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [teamMapping, files])

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Activity className="w-12 h-12 text-emerald-500 animate-pulse" />
      </div>
    )
  }

  if (!teamData) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <div className="text-center">
          <Users className="w-16 h-16 text-neutral-600 mx-auto mb-4" />
          <p className="text-neutral-400">No team data available. Import files to analyze.</p>
        </div>
      </div>
    )
  }

  const { teams, summary } = teamData

  const getRiskColor = (score: number) => {
    if (score >= 80) return 'text-rose-500'
    if (score >= 60) return 'text-orange-500'
    if (score >= 40) return 'text-yellow-500'
    return 'text-emerald-500'
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6 md:space-y-8">
        <header className="flex items-center gap-3 md:gap-4 border-b border-neutral-800 pb-4 md:pb-6">
          <div className="p-2 md:p-3 bg-blue-500/10 rounded-lg md:rounded-xl">
            <Users className="w-6 h-6 md:w-8 md:h-8 text-blue-500" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Team Aggregation</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Analyze risk and health scores by engineering team.</p>
          </div>
        </header>

        {/* Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
          <div className="bg-neutral-900/50 border border-neutral-800 p-3 md:p-6 rounded-xl md:rounded-2xl">
            <div className="text-xs md:text-neutral-400 text-xs md:text-sm uppercase mb-2">Total Teams</div>
            <div className="text-2xl md:text-4xl font-bold text-white">{summary.total_teams}</div>
          </div>
          <div className="bg-neutral-900/50 border border-neutral-800 p-3 md:p-6 rounded-xl md:rounded-2xl">
            <div className="text-xs md:text-neutral-400 text-xs md:text-sm uppercase mb-2">Avg Risk Score</div>
            <div className={`text-2xl md:text-4xl font-bold ${summary.average_risk_score >= 60 ? 'text-rose-500' : 'text-emerald-500'}`}>
              {summary.average_risk_score.toFixed(1)}
            </div>
          </div>
          <div className="bg-neutral-900/50 border border-neutral-800 p-3 md:p-6 rounded-xl md:rounded-2xl">
            <div className="text-xs md:text-neutral-400 text-xs md:text-sm uppercase mb-2">Avg Health Score</div>
            <div className="text-2xl md:text-4xl font-bold text-white">{summary.average_health_score.toFixed(1)}/10</div>
          </div>
          <div className="bg-neutral-900/50 border border-neutral-800 p-3 md:p-6 rounded-xl md:rounded-2xl">
            <div className="text-xs md:text-neutral-400 text-xs md:text-sm uppercase mb-2">Critical Issues</div>
            <div className="text-2xl md:text-4xl font-bold text-rose-500">{summary.total_critical_issues}</div>
          </div>
        </div>

        {/* Team Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {teams.map((team, idx: number) => (
            <div key={idx} className="bg-neutral-900/50 border border-neutral-800 rounded-xl md:rounded-2xl p-4 md:p-6">
              <div className="flex items-center justify-between mb-3 md:mb-4">
                <div className="flex items-center gap-2 md:gap-3">
                  <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-blue-500/10 flex items-center justify-center">
                    <Users className="w-4 h-4 md:w-5 md:h-5 text-blue-500" />
                  </div>
                  <h3 className="font-bold text-base md:text-lg">{team.team_name}</h3>
                </div>
                <div className={`text-xl md:text-2xl font-bold ${getRiskColor(team.risk_score)}`}>
                  {team.risk_score}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 md:gap-4 mb-3 md:mb-4">
                <div className="bg-neutral-950 border border-neutral-800 p-2 md:p-3 rounded-lg md:rounded-xl">
                  <div className="text-xs text-neutral-500 uppercase mb-1">Health Score</div>
                  <div className="text-lg font-bold text-white">{team.health_score.toFixed(1)}/10</div>
                </div>
                <div className="bg-neutral-950 border border-neutral-800 p-2 md:p-3 rounded-lg md:rounded-xl">
                  <div className="text-xs text-neutral-500 uppercase mb-1">Files</div>
                  <div className="text-lg font-bold text-white">{team.files.length}</div>
                </div>
              </div>

              <div className="space-y-2 mb-3 md:mb-4">
                <div className="flex items-center justify-between text-xs md:text-sm">
                  <span className="text-neutral-400">Critical Issues</span>
                  <span className="text-rose-500 font-semibold">{team.critical_issues}</span>
                </div>
                <div className="flex items-center justify-between text-xs md:text-sm">
                  <span className="text-neutral-400">High Issues</span>
                  <span className="text-orange-500 font-semibold">{team.high_issues}</span>
                </div>
                <div className="flex items-center justify-between text-xs md:text-sm">
                  <span className="text-neutral-400">Medium Issues</span>
                  <span className="text-yellow-500 font-semibold">{team.medium_issues}</span>
                </div>
              </div>

              <div className="bg-neutral-950 border border-neutral-800 rounded-lg md:rounded-xl p-3 md:p-4">
                <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Top Issues</h4>
                <div className="space-y-2">
                  {team.top_issues.slice(0, 2).map((issue: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-neutral-300">
                      <AlertTriangle className="w-3 h-3 md:w-4 md:h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                      <span>{issue}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3 md:mt-4">
                <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Recommendations</h4>
                <div className="space-y-2">
                  {team.recommendations.slice(0, 2).map((rec: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-emerald-400">
                      <CheckCircle className="w-3 h-3 md:w-4 md:h-4 flex-shrink-0 mt-0.5" />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary Stats */}
        <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl md:rounded-2xl p-4 md:p-6">
          <h3 className="text-base md:text-lg font-semibold text-white mb-3 md:mb-4">Team Summary</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-6">
            <div className="bg-neutral-950 border border-neutral-800 p-3 md:p-4 rounded-lg md:rounded-xl">
              <div className="text-xs md:text-sm text-neutral-500 uppercase mb-1">Highest Risk Team</div>
              <div className="text-lg md:text-xl font-bold text-rose-500">{summary.team_with_highest_risk}</div>
            </div>
            <div className="bg-neutral-950 border border-neutral-800 p-3 md:p-4 rounded-lg md:rounded-xl">
              <div className="text-xs md:text-sm text-neutral-500 uppercase mb-1">Lowest Risk Team</div>
              <div className="text-lg md:text-xl font-bold text-emerald-500">{summary.team_with_lowest_risk}</div>
            </div>
            <div className="bg-neutral-950 border border-neutral-800 p-3 md:p-4 rounded-lg md:rounded-xl">
              <div className="text-xs md:text-sm text-neutral-500 uppercase mb-1">Total High Issues</div>
              <div className="text-lg md:text-xl font-bold text-orange-500">{summary.total_high_issues}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
