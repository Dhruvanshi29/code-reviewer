import { SearchX, CheckCircle2 } from 'lucide-react'
import { getDeadCode } from '../api/reviewApi'
import { AnalysisLoading } from '../components/AnalysisShell'
import { useAnalysis } from '../hooks/useAnalysis'

export default function DeadCodeExplorer() {
  const result = useAnalysis(getDeadCode)

  return (
    <div className="text-neutral-200 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6 md:space-y-8">
        <header className="flex items-center gap-3 md:gap-4 border-b border-neutral-800 pb-4 md:pb-6">
          <div className="p-2 md:p-3 bg-rose-500/10 rounded-lg md:rounded-xl">
            <SearchX className="w-6 h-6 md:w-8 md:h-8 text-rose-400" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Dead Code Explorer</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Code that looks unused in the files you loaded. Check before deleting anything.</p>
          </div>
        </header>

        {!result && <AnalysisLoading label="Looking for unused code…" />}
        {result?.dead_code.length === 0 && <p className="py-12 text-center text-neutral-400">No unused code found.</p>}

        <div className="grid gap-3 md:gap-4">
          {result?.dead_code.map((item, idx) => (
            <div key={idx} className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl flex items-start justify-between group hover:border-rose-500/30 transition-colors flex-col md:flex-row">
              <div className="flex-1 mb-4 md:mb-0">
                <div className="flex items-center gap-2 md:gap-3 mb-2">
                  <span className="px-2 py-1 rounded-md text-xs font-semibold bg-neutral-800 text-neutral-300">
                    {item.entity_type}
                  </span>
                  <h3 className="text-base md:text-lg font-bold text-white font-mono">{item.entity_name}</h3>
                </div>
                <p className="text-xs md:text-sm text-neutral-400 font-mono mb-3">{item.file_name}</p>
                <div className="bg-neutral-950 border border-neutral-800 rounded-lg p-2 md:p-3 text-xs md:text-sm text-neutral-300">
                  {item.reason}
                </div>
              </div>
              
              <div className="ml-0 md:ml-8 flex flex-col items-end gap-3 md:gap-4">
                <div className="flex flex-col items-end">
                  <span className="text-xs md:text-sm font-medium text-neutral-500 mb-1">Confidence</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xl md:text-2xl font-bold text-rose-400">{Math.round(item.confidence)}%</span>
                    {item.confidence > 90 && <CheckCircle2 className="w-4 h-4 md:w-5 md:h-5 text-emerald-400" />}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
