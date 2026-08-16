import { useState } from 'react'
import { ShieldAlert, Bug, ArrowDown, Settings } from 'lucide-react'

interface RootCauseResult {
  issue: string
  root_cause: string
  affected_files: string[]
  affected_modules: string[]
  recommended_fix: string
}

export default function RootCauseExplorer() {
  const [issue, setIssue] = useState('Slow database query on login endpoint')
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<RootCauseResult | null>(null)

  const analyze = () => {
    setAnalyzing(true)
    setTimeout(() => {
      setResult({
        issue: issue,
        root_cause: "Missing composite database index on (email, status) column causing full table scans during authentication.",
        affected_files: ["auth_repository.py", "user_service.py"],
        affected_modules: ["auth", "database"],
        recommended_fix: "CREATE INDEX idx_user_auth ON users (email, status);"
      })
      setAnalyzing(false)
    }, 1500)
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6 md:space-y-8">
        <header className="flex items-center gap-3 md:gap-4 border-b border-neutral-800 pb-4 md:pb-6">
          <div className="p-2 md:p-3 bg-orange-500/10 rounded-lg md:rounded-xl">
            <ShieldAlert className="w-6 h-6 md:w-8 md:h-8 text-orange-400" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Root Cause Explorer</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Trace surface-level bugs down to their deep architectural origin.</p>
          </div>
        </header>

        <div className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl backdrop-blur-sm">
          <label className="block text-xs md:text-sm font-medium text-neutral-400 mb-2">Describe the Issue</label>
          <div className="flex flex-col gap-3 md:gap-4">
            <textarea 
              value={issue}
              onChange={e => setIssue(e.target.value)}
              rows={3}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 md:px-4 py-2 md:py-3 text-white focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/50 transition-all resize-none text-xs md:text-base"
            />
            <button 
              onClick={analyze}
              disabled={analyzing || !issue}
              className="bg-orange-600 hover:bg-orange-500 text-white px-6 md:px-8 py-2 md:py-3 rounded-xl font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 self-end text-sm md:text-base"
            >
              <Bug className={`w-4 h-4 md:w-5 md:h-5 ${analyzing ? 'animate-pulse' : ''}`} />
              {analyzing ? 'Tracing Origin...' : 'Find Root Cause'}
            </button>
          </div>
        </div>

        {result && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col items-center">
            
            <div className="w-full bg-neutral-900 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl flex items-start gap-3 md:gap-4">
               <Bug className="w-5 h-5 md:w-6 md:h-6 text-red-400 flex-shrink-0" />
               <div>
                 <h4 className="text-xs md:text-sm font-medium text-neutral-500 mb-1">Observed Issue</h4>
                 <p className="text-white text-sm md:text-base">{result.issue}</p>
               </div>
            </div>

            <div className="w-1 bg-gradient-to-b from-neutral-800 to-orange-500/50 h-12 md:h-16 my-2 relative">
               <ArrowDown className="absolute -bottom-3 md:-bottom-4 left-1/2 -translate-x-1/2 w-5 h-5 md:w-6 md:h-6 text-orange-500" />
            </div>

            <div className="w-full bg-orange-500/5 border border-orange-500/30 p-6 md:p-8 rounded-xl md:rounded-2xl shadow-lg shadow-orange-900/10">
               <div className="flex items-center gap-2 md:gap-3 mb-4 md:mb-6 border-b border-orange-500/20 pb-3 md:pb-4">
                  <ShieldAlert className="w-6 h-6 md:w-8 md:h-8 text-orange-400" />
                  <h3 className="text-xl md:text-2xl font-bold text-orange-400">Root Cause</h3>
               </div>
               
               <p className="text-base md:text-lg text-white mb-6 md:mb-8">{result.root_cause}</p>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-6 md:mb-8">
                  <div>
                    <h4 className="text-xs md:text-sm font-semibold text-neutral-400 uppercase mb-2">Affected Files</h4>
                    <div className="flex flex-wrap gap-2">
                      {result.affected_files.map((f: string, i: number) => (
                        <span key={i} className="px-2 md:px-3 py-1 bg-neutral-950 border border-neutral-800 rounded-lg text-xs md:text-sm text-neutral-300 font-mono">{f}</span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs md:text-sm font-semibold text-neutral-400 uppercase mb-2">Affected Modules</h4>
                    <div className="flex flex-wrap gap-2">
                      {result.affected_modules.map((m: string, i: number) => (
                        <span key={i} className="px-2 md:px-3 py-1 bg-neutral-950 border border-neutral-800 rounded-lg text-xs md:text-sm text-neutral-300 font-mono">{m}</span>
                      ))}
                    </div>
                  </div>
               </div>

               <div className="bg-neutral-950 border border-emerald-500/30 rounded-xl p-4 md:p-6">
                 <div className="flex items-center gap-2 mb-2 md:mb-3">
                   <Settings className="w-4 h-4 md:w-5 md:h-5 text-emerald-400" />
                   <h4 className="font-bold text-emerald-400 text-sm md:text-base">Recommended Fix</h4>
                 </div>
                 <code className="text-emerald-300 font-mono text-xs md:text-sm">{result.recommended_fix}</code>
               </div>
            </div>

          </div>
        )}
      </div>
    </div>
  )
}
