import { useEffect, useState } from 'react'
import { Target, AlertTriangle, ShieldAlert, FileText } from 'lucide-react'
import { getRiskHeatmap } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

interface RiskHeatmapData {
  critical_files: string[]
  high_risk_files: string[]
  medium_risk_files: string[]
  low_risk_files: string[]
}

export default function RiskHeatmap() {
  const [loading, setLoading] = useState(true)
  const [heatmap, setHeatmap] = useState<RiskHeatmapData | null>(null)

  const { files } = useReviewStore()

  useEffect(() => {
    getRiskHeatmap(files)
      .then(data => {
        setHeatmap(data)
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
          <Target className="w-12 h-12 text-rose-500 mx-auto mb-4 animate-bounce" />
          <h2 className="text-xl font-semibold text-neutral-300">Rendering Risk Heatmap...</h2>
        </div>
      </div>
    )
  }

  const sections = [
    { title: "Critical Risk", files: heatmap?.critical_files || [], color: "text-rose-500", border: "border-rose-500/30", bg: "bg-rose-500/10", icon: <ShieldAlert className="w-5 h-5" /> },
    { title: "High Risk", files: heatmap?.high_risk_files || [], color: "text-orange-500", border: "border-orange-500/30", bg: "bg-orange-500/10", icon: <AlertTriangle className="w-5 h-5" /> },
    { title: "Medium Risk", files: heatmap?.medium_risk_files || [], color: "text-yellow-500", border: "border-yellow-500/30", bg: "bg-yellow-500/10", icon: <Target className="w-5 h-5" /> },
    { title: "Low Risk", files: heatmap?.low_risk_files || [], color: "text-emerald-500", border: "border-emerald-500/30", bg: "bg-emerald-500/10", icon: <FileText className="w-5 h-5" /> }
  ]

  return (
    <div className="p-4 md:p-8 h-full overflow-y-auto">
      <div className="mb-6 md:mb-8 border-b border-neutral-800 pb-4 md:pb-6">
        <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-rose-400 to-orange-500 bg-clip-text text-transparent flex items-center gap-2 md:gap-3">
          <Target className="w-6 h-6 md:w-8 md:h-8 text-rose-400" />
          Repository Risk Heatmap
        </h1>
        <p className="text-xs md:text-sm text-neutral-400 mt-2">Identify and prioritize vulnerable codebase segments.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        {sections.map((sec, idx) => (
          <div key={idx} className={`border ${sec.border} ${sec.bg} rounded-lg md:rounded-xl p-4 md:p-6 backdrop-blur-sm`}>
            <div className={`flex items-center gap-2 mb-3 md:mb-4 ${sec.color} font-semibold text-base md:text-lg`}>
              {sec.icon} {sec.title}
            </div>
            <div className="space-y-2">
              {sec.files.map((file: string, fIdx: number) => (
                <div key={fIdx} className="bg-neutral-950/50 p-2 md:p-3 rounded-lg text-xs md:text-sm font-mono text-neutral-300 flex items-center justify-between border border-neutral-800">
                  {file}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
