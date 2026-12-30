import { useState } from 'react'
import { GitMerge, Activity, AlertTriangle, ArrowRight } from 'lucide-react'
import { getChangeImpact, type ChangeImpact } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

export default function ChangeImpactAnalysis() {
  const files = useReviewStore((s) => s.files)
  const [targetFile, setTargetFile] = useState(() => useReviewStore.getState().activeFile ?? files[0]?.name ?? '')
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<ChangeImpact | null>(null)

  const analyze = () => {
    setAnalyzing(true)
    setResult(null)
    getChangeImpact(files, targetFile)
      .then(setResult)
      .catch(() => undefined) // AnalysisShell shows the error
      .finally(() => setAnalyzing(false))
  }

  return (
    <div className="text-neutral-200 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6 md:space-y-8">
        <header className="flex items-center gap-3 md:gap-4 border-b border-neutral-800 pb-4 md:pb-6">
          <div className="p-2 md:p-3 bg-blue-500/10 rounded-lg md:rounded-xl">
            <GitMerge className="w-6 h-6 md:w-8 md:h-8 text-blue-400" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Change Impact Analyzer</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Predict the blast radius before modifying critical files.</p>
          </div>
        </header>

        <div className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl backdrop-blur-sm">
          <label htmlFor="target-file" className="block text-xs md:text-sm font-medium text-neutral-400 mb-2">Target File to Modify</label>
          <div className="flex flex-col md:flex-row gap-3 md:gap-4">
            <select
              id="target-file"
              value={targetFile}
              onChange={e => setTargetFile(e.target.value)}
              className="flex-1 bg-neutral-950 border border-neutral-800 rounded-xl px-3 md:px-4 py-2 md:py-3 text-white focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all text-xs md:text-base"
            >
              {files.map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}
            </select>
            <button 
              onClick={analyze}
              disabled={analyzing}
              className="bg-blue-600 hover:bg-blue-500 text-white px-6 md:px-8 py-2 md:py-3 rounded-xl font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm md:text-base"
            >
              {analyzing ? <Activity className="w-4 h-4 md:w-5 md:h-5 animate-pulse" /> : <ArrowRight className="w-4 h-4 md:w-5 md:h-5" />}
              {analyzing ? 'Analyzing...' : 'Predict Impact'}
            </button>
          </div>
        </div>

        {result && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-4 md:space-y-6">
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl md:rounded-2xl p-4 md:p-6 flex items-start gap-3 md:gap-4">
              <AlertTriangle className="w-5 h-5 md:w-6 md:h-6 text-red-400 flex-shrink-0 mt-0.5 md:mt-1" />
              <div>
                <h3 className="text-lg md:text-xl font-bold text-red-400">Blast radius</h3>
                <p className="text-red-200/70 mt-1 text-sm md:text-base">{result.blast_radius}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
              <div className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl">
                <h4 className="text-xs md:text-sm font-semibold text-neutral-400 uppercase tracking-wider mb-3 md:mb-4">Affected Files</h4>
                <ul className="space-y-2 md:space-y-3">
                  {result.affected_files.map((f: string, i: number) => (
                    <li key={i} className="flex items-center gap-2 text-neutral-300 bg-neutral-950 p-2 rounded-lg border border-neutral-800 text-xs md:text-sm">
                      <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-blue-400" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl">
                <h4 className="text-xs md:text-sm font-semibold text-neutral-400 uppercase tracking-wider mb-3 md:mb-4">Affected Endpoints</h4>
                <ul className="space-y-2 md:space-y-3">
                  {result.affected_endpoints.map((e: string, i: number) => (
                    <li key={i} className="flex items-center gap-2 text-neutral-300 bg-neutral-950 p-2 rounded-lg border border-neutral-800 font-mono text-xs md:text-sm">
                      <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-purple-400" />
                      {e}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl">
                <h4 className="text-xs md:text-sm font-semibold text-neutral-400 uppercase tracking-wider mb-3 md:mb-4">Affected Workflows</h4>
                <ul className="space-y-2 md:space-y-3">
                  {result.affected_workflows.map((w: string, i: number) => (
                    <li key={i} className="flex items-center gap-2 text-neutral-300 bg-neutral-950 p-2 rounded-lg border border-neutral-800 text-xs md:text-sm">
                      <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-emerald-400" />
                      {w}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
