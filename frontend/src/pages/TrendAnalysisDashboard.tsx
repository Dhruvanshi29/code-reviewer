import { useEffect, useState } from 'react'
import { TrendingUp, TrendingDown, Activity, AlertTriangle, BarChart3, Clock, CheckCircle } from 'lucide-react'
import { analyzeTrends } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

export default function TrendAnalysisDashboard() {
  const [loading, setLoading] = useState(true)
  const [trendData, setTrendData] = useState<any>(null)
  const [scanHistory, setScanHistory] = useState<any[]>([])

  const { files } = useReviewStore()

  useEffect(() => {
    const loadHistory = async () => {
      // Simulate loading historical scan data
      setScanHistory([
        {
          scan_id: "scan-001",
          date: "2024-01-01",
          risk_score: 85,
          health_score: 4.5,
          critical_issues: 5,
          high_issues: 12,
          medium_issues: 18,
          low_issues: 25
        },
        {
          scan_id: "scan-002",
          date: "2024-01-15",
          risk_score: 78,
          health_score: 5.2,
          critical_issues: 3,
          high_issues: 10,
          medium_issues: 15,
          low_issues: 22
        },
        {
          scan_id: "scan-003",
          date: "2024-02-01",
          risk_score: 72,
          health_score: 6.1,
          critical_issues: 2,
          high_issues: 8,
          medium_issues: 12,
          low_issues: 20
        }
      ])
    }
    loadHistory()
  }, [])

  useEffect(() => {
    if (scanHistory.length > 0) {
      analyzeTrends(scanHistory)
        .then(data => setTrendData(data))
        .catch(err => console.error(err))
        .finally(() => setLoading(false))
    }
  }, [scanHistory])

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Activity className="w-12 h-12 text-emerald-500 animate-pulse" />
      </div>
    )
  }

  if (!trendData) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-16 h-16 text-neutral-600 mx-auto mb-4" />
          <p className="text-neutral-400">No historical data available. Run multiple scans to see trends.</p>
        </div>
      </div>
    )
  }

  const { trend_summary, health_trends, risk_distribution, improvement_areas, regression_areas, predictions } = trendData

  const getTrendColor = (trend: string) => {
    switch (trend) {
      case 'improving': return 'text-emerald-500'
      case 'regressing': return 'text-rose-500'
      default: return 'text-neutral-500'
    }
  }

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'improving': return <TrendingUp className="w-4 h-4" />
      case 'regressing': return <TrendingDown className="w-4 h-4" />
      default: return <Activity className="w-4 h-4" />
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6 md:space-y-8">
        <header className="flex items-center gap-3 md:gap-4 border-b border-neutral-800 pb-4 md:pb-6">
          <div className="p-2 md:p-3 bg-emerald-500/10 rounded-lg md:rounded-xl">
            <TrendingUp className="w-6 h-6 md:w-8 md:h-8 text-emerald-500" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Trend Analysis</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Track repository health improvements and regressions over time.</p>
          </div>
        </header>

        {/* Summary Card */}
        <div className="bg-gradient-to-br from-emerald-900/20 to-neutral-900 border border-emerald-500/20 rounded-2xl md:rounded-3xl p-4 md:p-8">
          <div className="flex items-center justify-between flex-col md:flex-row">
            <div className="w-full md:w-auto">
              <h2 className="text-neutral-400 uppercase tracking-widest font-semibold text-xs md:text-sm mb-2">Overall Trend</h2>
              <div className="flex items-center gap-2 md:gap-3 mb-2">
                <span className={`text-3xl md:text-5xl font-black ${trend_summary.overall_improvement === 'Improving' ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {trend_summary.overall_improvement}
                </span>
                <span className="text-lg md:text-2xl text-neutral-400">
                  {trend_summary.risk_score_change > 0 ? '+' : ''}{trend_summary.risk_score_change} risk score
                </span>
              </div>
              <p className="text-neutral-400 mt-4 text-sm md:text-base">
                Health score improved from {trend_summary.health_score_change - 2.5} to {trend_summary.health_score_change} over {trend_summary.time_period}
              </p>
            </div>
            <div className="hidden md:flex gap-8 mt-4 md:mt-0">
              <div className="text-center">
                <div className="text-3xl md:text-4xl font-bold text-white">{trend_summary.issue_reduction}</div>
                <div className="text-xs text-neutral-500 uppercase mt-1">Issues Reduced</div>
              </div>
            </div>
          </div>
        </div>

        {/* Health Trends */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {health_trends.map((trend: any, idx: number) => (
            <div key={idx} className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl">
              <div className="flex items-center justify-between mb-3 md:mb-4">
                <h3 className="text-neutral-400 font-semibold capitalize text-sm md:text-base">{trend.metric.replace('_', ' ')}</h3>
                <div className={`flex items-center gap-1 ${getTrendColor(trend.trend)}`}>
                  {getTrendIcon(trend.trend)}
                  <span className="text-xs md:text-sm font-semibold">{trend.change}</span>
                </div>
              </div>
              <div className="text-3xl md:text-4xl font-bold text-white mb-2">{trend.current.toFixed(1)}/10</div>
              <div className="w-full bg-neutral-800 h-1.5 md:h-2 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${trend.trend === 'improving' ? 'bg-emerald-500' : trend.trend === 'regressing' ? 'bg-rose-500' : 'bg-neutral-500'}`} 
                  style={{ width: `${(trend.current / 10) * 100}%` }} 
                />
              </div>
            </div>
          ))}
        </div>

        {/* Risk Distribution */}
        <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl md:rounded-2xl p-4 md:p-6">
          <h3 className="text-base md:text-lg font-semibold text-white mb-3 md:mb-4">Risk Distribution Changes</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {Object.entries(risk_distribution).map(([key, value]: [string, any], idx: number) => (
              <div key={idx} className="bg-neutral-950 border border-neutral-800 p-3 md:p-4 rounded-lg md:rounded-xl">
                <div className="text-xs md:text-sm font-semibold text-neutral-400 uppercase mb-2 capitalize">{key.replace('_', ' ')}</div>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-xl md:text-2xl font-bold text-white">{value.current}</span>
                  <span className="text-xs text-neutral-500">current</span>
                </div>
                <div className="text-xs text-neutral-500">
                  Previous: {value.previous} ({value.change})
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Improvement Areas */}
        <div className="bg-neutral-900/50 border border-emerald-500/20 rounded-xl md:rounded-2xl p-4 md:p-6">
          <div className="flex items-center gap-2 md:gap-3 mb-3 md:mb-4">
            <CheckCircle className="w-5 h-5 md:w-6 md:h-6 text-emerald-500" />
            <h3 className="text-base md:text-lg font-semibold text-white">Improvement Areas</h3>
          </div>
          <div className="space-y-2 md:space-y-3">
            {improvement_areas.map((area: string, idx: number) => (
              <div key={idx} className="flex items-start gap-2 md:gap-3 bg-emerald-900/10 p-2 md:p-3 rounded-lg md:rounded-xl">
                <CheckCircle className="w-4 h-4 md:w-5 md:h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                <span className="text-xs md:text-sm text-neutral-300">{area}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Regression Areas */}
        <div className="bg-neutral-900/50 border border-rose-500/20 rounded-xl md:rounded-2xl p-4 md:p-6">
          <div className="flex items-center gap-2 md:gap-3 mb-3 md:mb-4">
            <AlertTriangle className="w-5 h-5 md:w-6 md:h-6 text-rose-500" />
            <h3 className="text-base md:text-lg font-semibold text-white">Regression Areas</h3>
          </div>
          <div className="space-y-2 md:space-y-3">
            {regression_areas.map((area: string, idx: number) => (
              <div key={idx} className="flex items-start gap-2 md:gap-3 bg-rose-900/10 p-2 md:p-3 rounded-lg md:rounded-xl">
                <AlertTriangle className="w-4 h-4 md:w-5 md:h-5 text-rose-500 flex-shrink-0 mt-0.5" />
                <span className="text-xs md:text-sm text-neutral-300">{area}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Predictions */}
        <div className="bg-neutral-900/50 border border-blue-500/20 rounded-xl md:rounded-2xl p-4 md:p-6">
          <div className="flex items-center gap-2 md:gap-3 mb-3 md:mb-4">
            <Activity className="w-5 h-5 md:w-6 md:h-6 text-blue-500" />
            <h3 className="text-base md:text-lg font-semibold text-white">Predictions</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div className="bg-neutral-950 border border-neutral-800 p-3 md:p-4 rounded-lg md:rounded-xl">
              <div className="text-xs md:text-sm text-neutral-500 uppercase mb-1">Next Scan Risk Score</div>
              <div className="text-2xl md:text-3xl font-bold text-white">{predictions.next_scan_risk_score}</div>
            </div>
            <div className="bg-neutral-950 border border-neutral-800 p-3 md:p-4 rounded-lg md:rounded-xl">
              <div className="text-xs md:text-sm text-neutral-500 uppercase mb-1">Expected Health Score</div>
              <div className="text-2xl md:text-3xl font-bold text-white">{predictions.expected_health_score.toFixed(1)}/10</div>
            </div>
            <div className="bg-neutral-950 border border-neutral-800 p-3 md:p-4 rounded-lg md:rounded-xl">
              <div className="text-xs md:text-sm text-neutral-500 uppercase mb-1">Time to Critical</div>
              <div className="text-2xl md:text-3xl font-bold text-white">{predictions.time_to_critical}</div>
            </div>
          </div>
          <div className="mt-3 md:mt-4">
            <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Recommendations</h4>
            <div className="space-y-2">
              {predictions.recommendations.map((rec: string, idx: number) => (
                <div key={idx} className="flex items-start gap-2 text-xs md:text-sm text-neutral-300">
                  <span className="text-blue-500 font-bold">•</span>
                  {rec}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
