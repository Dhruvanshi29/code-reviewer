import { useState } from 'react'
import { Network, Layers, Box, Database, ArrowDownToLine } from 'lucide-react'

export default function DependencyExplorer() {
  const [activeTab, setActiveTab] = useState<'files' | 'modules' | 'services'>('services')

  const dummyData = {
    services: [
      { name: 'Payment Service', deps: ['Order Service', 'Stripe API'] },
      { name: 'Order Service', deps: ['User Service', 'Inventory Service'] },
      { name: 'User Service', deps: ['PostgreSQL DB', 'Auth Service'] },
      { name: 'Auth Service', deps: ['Redis Cache', 'PostgreSQL DB'] },
    ]
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-4 md:p-8 flex flex-col">
      <header className="flex items-center justify-between border-b border-neutral-800 pb-4 md:pb-6 mb-6 md:mb-8">
        <div className="flex items-center gap-3 md:gap-4">
          <div className="p-2 md:p-3 bg-purple-500/10 rounded-lg md:rounded-xl">
            <Network className="w-6 h-6 md:w-8 md:h-8 text-purple-400" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Dependency Explorer</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Visualize structural couplings across the codebase.</p>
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

      <div className="flex-1 bg-neutral-900/40 border border-neutral-800 rounded-xl md:rounded-2xl overflow-hidden relative backdrop-blur-md p-4 md:p-8 flex items-center justify-center">
        {/* Placeholder for actual DAG visualization like React Flow */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-purple-900/20 via-neutral-950 to-neutral-950 pointer-events-none" />
        
        <div className="relative z-10 w-full max-w-4xl">
          {activeTab === 'services' ? (
            <div className="space-y-4 md:space-y-6">
              {dummyData.services.map((svc, i) => (
                <div key={i} className="flex flex-col items-center group">
                  <div className="bg-neutral-900 border border-purple-500/30 px-4 md:px-6 py-3 md:py-4 rounded-lg md:rounded-xl flex items-center gap-2 md:gap-3 w-56 md:w-64 justify-center shadow-lg shadow-purple-900/20 transition-all hover:border-purple-400">
                    <Box className="w-4 h-4 md:w-5 md:h-5 text-purple-400" />
                    <span className="font-semibold text-white text-sm md:text-base">{svc.name}</span>
                  </div>
                  {svc.deps.length > 0 && (
                    <div className="flex flex-col items-center mt-3 md:mt-4">
                      <ArrowDownToLine className="w-4 h-4 md:w-5 md:h-5 text-neutral-600 mb-3 md:mb-4" />
                      <div className="flex flex-wrap gap-2 md:gap-4">
                        {svc.deps.map((dep, j) => (
                          <div key={j} className="bg-neutral-950 border border-neutral-800 px-3 md:px-4 py-1.5 md:py-2 rounded-lg text-xs md:text-sm text-neutral-400 flex items-center gap-2">
                            <Database className="w-3 h-3 md:w-4 md:h-4 text-neutral-500" />
                            {dep}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {i < dummyData.services.length - 1 && <div className="h-8 md:h-12 border-l border-dashed border-neutral-700 my-3 md:my-4" />}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-neutral-500 flex flex-col items-center">
              <Layers className="w-12 h-12 md:w-16 md:h-16 mb-3 md:mb-4 opacity-50" />
              <p className="text-sm md:text-base">Visualization for {activeTab} is structurally identical.</p>
              <p className="text-xs md:text-sm mt-2">Connect a graph library like React Flow here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
