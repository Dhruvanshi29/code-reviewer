import { useState } from 'react'
import { Network, Box, ArrowRight } from 'lucide-react'
import { getDependencyMaps } from '../api/reviewApi'
import { AnalysisLoading } from '../components/AnalysisShell'
import { useAnalysis } from '../hooks/useAnalysis'

export default function DependencyExplorer() {
  const [activeTab, setActiveTab] = useState<'files' | 'modules' | 'services'>('files')
  const maps = useAnalysis(getDependencyMaps)
  const current = maps && {
    files: maps.file_dependencies,
    modules: maps.module_dependencies,
    services: maps.service_dependencies,
  }[activeTab]
  const rows = Object.entries(current ?? {}).filter(([, deps]) => deps.length > 0)

  return (
    <div className="text-neutral-200 p-4 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-800 pb-4 md:pb-6 mb-6 md:mb-8">
        <div className="flex items-center gap-3 md:gap-4">
          <div className="p-2 md:p-3 bg-purple-500/10 rounded-lg md:rounded-xl">
            <Network className="w-6 h-6 md:w-8 md:h-8 text-purple-400" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Dependency Explorer</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">What each part of your project depends on.</p>
          </div>
        </div>
        
        <div className="flex bg-neutral-900 rounded-lg p-1 border border-neutral-800">
          {(['files', 'modules', 'services'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 md:px-4 py-1.5 md:py-2 rounded-md text-xs md:text-sm font-medium transition-all ${
                activeTab === tab ? 'bg-neutral-800 text-white shadow-sm' : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/50'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      </header>

      {!maps && <AnalysisLoading label="Mapping dependencies…" />}
      {maps && rows.length === 0 && <p className="py-12 text-center text-neutral-400">No dependencies found between {activeTab}.</p>}

      <ul className="space-y-3">
        {rows.map(([name, deps]) => (
          <li key={name} className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-900/50 p-4 md:flex-row md:items-center">
            <span className="flex min-w-0 items-center gap-2 font-mono text-sm font-semibold text-white md:w-1/3">
              <Box className="h-4 w-4 flex-shrink-0 text-purple-400" aria-hidden="true" />
              <span className="break-all">{name}</span>
            </span>
            <ArrowRight className="hidden h-4 w-4 flex-shrink-0 text-neutral-500 md:block" aria-label="depends on" />
            <span className="flex flex-wrap gap-2">
              {deps.map((dep) => (
                <span key={dep} className="break-all rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 py-1 font-mono text-xs text-neutral-300">{dep}</span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
