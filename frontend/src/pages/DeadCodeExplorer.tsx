import { SearchX, Trash2, CheckCircle2 } from 'lucide-react'

export default function DeadCodeExplorer() {
  const deadCodeList = [
    { file: 'legacy_payment.py', type: 'Module', name: 'legacy_payment', confidence: 95, reason: 'Never imported or referenced in AST relationships.' },
    { file: 'utils/string_helpers.py', type: 'Function', name: 'capitalize_all', confidence: 88, reason: 'Exported but no call sites detected globally.' },
    { file: 'api/v1/old_routes.py', type: 'API', name: 'GET /v1/users', confidence: 100, reason: 'Route deprecated and replaced by v2. No frontend consumers.' },
  ]

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6 md:space-y-8">
        <header className="flex items-center gap-3 md:gap-4 border-b border-neutral-800 pb-4 md:pb-6">
          <div className="p-2 md:p-3 bg-rose-500/10 rounded-lg md:rounded-xl">
            <SearchX className="w-6 h-6 md:w-8 md:h-8 text-rose-400" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Dead Code Explorer</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Identify unused logic, dead endpoints, and abandoned files safely.</p>
          </div>
        </header>

        <div className="grid gap-3 md:gap-4">
          {deadCodeList.map((item, idx) => (
            <div key={idx} className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl flex items-start justify-between group hover:border-rose-500/30 transition-colors flex-col md:flex-row">
              <div className="flex-1 mb-4 md:mb-0">
                <div className="flex items-center gap-2 md:gap-3 mb-2">
                  <span className="px-2 py-1 rounded-md text-xs font-semibold bg-neutral-800 text-neutral-300">
                    {item.type}
                  </span>
                  <h3 className="text-base md:text-lg font-bold text-white font-mono">{item.name}</h3>
                </div>
                <p className="text-xs md:text-sm text-neutral-400 font-mono mb-3">{item.file}</p>
                <div className="bg-neutral-950 border border-neutral-800 rounded-lg p-2 md:p-3 text-xs md:text-sm text-neutral-300">
                  {item.reason}
                </div>
              </div>
              
              <div className="ml-0 md:ml-8 flex flex-col items-end gap-3 md:gap-4">
                <div className="flex flex-col items-end">
                  <span className="text-xs md:text-sm font-medium text-neutral-500 mb-1">Confidence</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xl md:text-2xl font-bold text-rose-400">{item.confidence}%</span>
                    {item.confidence > 90 && <CheckCircle2 className="w-4 h-4 md:w-5 md:h-5 text-emerald-400" />}
                  </div>
                </div>
                
                <button className="flex items-center gap-2 px-3 md:px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg font-medium transition-colors border border-rose-500/20 text-xs md:text-sm">
                  <Trash2 className="w-3 h-3 md:w-4 md:h-4" />
                  Remove Code
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
