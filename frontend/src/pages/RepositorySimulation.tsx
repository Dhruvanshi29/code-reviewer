import { useState } from 'react'
import { Brain, Play, AlertOctagon, GitCommit } from 'lucide-react'

export default function RepositorySimulation() {
  const [scenario, setScenario] = useState('What happens if the Stripe Payment API goes down?')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<any>(null)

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
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex items-center gap-4 border-b border-neutral-800 pb-6">
          <div className="p-3 bg-cyan-500/10 rounded-xl">
            <Brain className="w-8 h-8 text-cyan-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-white tracking-tight">Repository Simulator</h1>
            <p className="text-neutral-400 mt-1">Run "What-If" failure scenarios across your system architecture.</p>
          </div>
        </header>

        <div className="bg-neutral-900/50 border border-neutral-800 p-6 rounded-2xl flex gap-4 backdrop-blur-sm">
          <input 
            type="text" 
            value={scenario}
            onChange={e => setScenario(e.target.value)}
            className="flex-1 bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 transition-all"
            placeholder="e.g. What happens if the Auth database drops?"
          />
          <button 
            onClick={simulate}
            disabled={running || !scenario}
            className="bg-cyan-600 hover:bg-cyan-500 text-white px-8 py-3 rounded-xl font-semibold transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <Play className={`w-5 h-5 ${running ? 'animate-pulse' : ''}`} />
            {running ? 'Running Simulation...' : 'Run Simulation'}
          </button>
        </div>

        {result && (
          <div className="animate-in fade-in zoom-in duration-500">
            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl overflow-hidden shadow-2xl">
              <div className="bg-neutral-950/50 p-6 border-b border-neutral-800 flex justify-between items-center">
                <h3 className="font-semibold text-neutral-300 flex items-center gap-2">
                  <GitCommit className="w-5 h-5 text-cyan-400" />
                  Simulation Results
                </h3>
                <span className="px-3 py-1 bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-bold rounded-lg flex items-center gap-2">
                  <AlertOctagon className="w-4 h-4" />
                  Impact: {result.impact_level}
                </span>
              </div>
              
              <div className="p-8">
                <div className="relative border-l-2 border-neutral-800 ml-3 space-y-8">
                  {result.failure_chain.map((step: string, idx: number) => (
                    <div key={idx} className="relative pl-8 animate-in fade-in slide-in-from-left-4" style={{ animationDelay: `${idx * 200}ms`, animationFillMode: 'both' }}>
                      <span className="absolute -left-[11px] top-1 w-5 h-5 rounded-full border-4 border-neutral-900 bg-cyan-500" />
                      <div className="bg-neutral-950 border border-neutral-800 p-4 rounded-xl shadow-sm">
                        <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1 block">Step {idx + 1}</span>
                        <p className={`text-lg ${step.includes('Bug') ? 'text-rose-400 font-semibold' : 'text-neutral-200'}`}>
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
