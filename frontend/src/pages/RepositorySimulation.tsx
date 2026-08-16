import { useState } from 'react'
import { Brain, Play, AlertOctagon, GitCommit } from 'lucide-react'

interface SimulationResult {
  scenario: string
  failure_chain: string[]
  impact_level: string
}

export default function RepositorySimulation() {
  const [scenario, setScenario] = useState('What happens if the Stripe Payment API goes down?')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<SimulationResult | null>(null)

  const simulate = () => {
    setRunning(true)
    setTimeout(() => {
      setResult({
        scenario: scenario,
        failure_chain: [
          "Payment processing fails returning 503",
          "Order Service rolls back transaction",
          "Inventory Service keeps item locked (Potential Bug!)",
          "Invoice Generation stops",
          "User receives generic 500 error instead of clean payment failure message"
        ],
        impact_level: "Critical"
      })
      setRunning(false)
    }, 2000)
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6 md:space-y-8">
        <header className="flex items-center gap-3 md:gap-4 border-b border-neutral-800 pb-4 md:pb-6">
          <div className="p-2 md:p-3 bg-cyan-500/10 rounded-lg md:rounded-xl">
            <Brain className="w-6 h-6 md:w-8 md:h-8 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Repository Simulator</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Run "What-If" failure scenarios across your system architecture.</p>
          </div>
        </header>

        <div className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl flex flex-col md:flex-row gap-3 md:gap-4 backdrop-blur-sm">
          <input 
            type="text" 
            value={scenario}
            onChange={e => setScenario(e.target.value)}
            className="flex-1 bg-neutral-950 border border-neutral-800 rounded-xl px-3 md:px-4 py-2 md:py-3 text-white focus:outline-none focus:border-cyan-500/50 transition-all text-xs md:text-base"
            placeholder="e.g. What happens if the Auth database drops?"
          />
          <button 
            onClick={simulate}
            disabled={running || !scenario}
            className="bg-cyan-600 hover:bg-cyan-500 text-white px-6 md:px-8 py-2 md:py-3 rounded-xl font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm md:text-base"
          >
            <Play className={`w-4 h-4 md:w-5 md:h-5 ${running ? 'animate-pulse' : ''}`} />
            {running ? 'Running Simulation...' : 'Run Simulation'}
          </button>
        </div>

        {result && (
          <div className="animate-in fade-in zoom-in duration-500">
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl md:rounded-3xl overflow-hidden shadow-2xl">
              <div className="bg-neutral-950/50 p-4 md:p-6 border-b border-neutral-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                <h3 className="font-semibold text-neutral-300 flex items-center gap-2 text-sm md:text-base">
                  <GitCommit className="w-4 h-4 md:w-5 md:h-5 text-cyan-400" />
                  Simulation Results
                </h3>
                <span className="px-2 md:px-3 py-1 bg-red-500/10 border border-red-500/20 text-red-400 text-xs md:text-sm font-bold rounded-lg flex items-center gap-1.5 md:gap-2">
                  <AlertOctagon className="w-3 h-3 md:w-4 md:h-4" />
                  Impact: {result.impact_level}
                </span>
              </div>
              
              <div className="p-4 md:p-8">
                <div className="relative border-l-2 border-neutral-800 ml-2 md:ml-3 space-y-4 md:space-y-8">
                  {result.failure_chain.map((step: string, idx: number) => (
                    <div key={idx} className="relative pl-6 md:pl-8 animate-in fade-in slide-in-from-left-4" style={{ animationDelay: `${idx * 200}ms`, animationFillMode: 'both' }}>
                      <span className="absolute -left-[9px] md:-left-[11px] top-1 w-4 h-4 md:w-5 md:h-5 rounded-full border-4 border-neutral-900 bg-cyan-500" />
                      <div className="bg-neutral-950 border border-neutral-800 p-3 md:p-4 rounded-lg md:rounded-xl shadow-sm">
                        <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1 block">Step {idx + 1}</span>
                        <p className={`text-sm md:text-lg ${step.includes('Bug') ? 'text-rose-400 font-semibold' : 'text-neutral-200'}`}>
                          {step}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
