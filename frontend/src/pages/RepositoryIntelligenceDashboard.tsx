import { Link } from 'react-router-dom'
import { Brain, Activity, ShieldAlert, GitMerge, Network, SearchX, Orbit, Search } from 'lucide-react'

export default function RepositoryIntelligenceDashboard() {
  const cards = [
    { title: 'Repository Health', path: '/health', icon: <Activity className="w-8 h-8 text-emerald-400" />, desc: 'View global engineering scores and trends' },
    { title: 'Change Impact', path: '/impact', icon: <GitMerge className="w-8 h-8 text-blue-400" />, desc: 'Predict blast radius of file modifications' },
    { title: 'Dependencies', path: '/dependencies', icon: <Network className="w-8 h-8 text-purple-400" />, desc: 'Visualize module and service couplings' },
    { title: 'Knowledge Graph', path: '/knowledge-graph', icon: <Orbit className="w-8 h-8 text-teal-400" />, desc: 'Explore files, symbols, APIs, tests, owners, and their relationships' },
    { title: 'Repo Search', path: '/repo-search', icon: <Search className="w-8 h-8 text-cyan-400" />, desc: 'Ask natural-language questions and jump to evidence-backed code results' },
    { title: 'Dead Code', path: '/dead-code', icon: <SearchX className="w-8 h-8 text-rose-400" />, desc: 'Find unused files and legacy logic' },
    { title: 'Root Cause', path: '/root-cause', icon: <ShieldAlert className="w-8 h-8 text-orange-400" />, desc: 'Trace bugs to their architectural origin' },
    { title: 'Simulation', path: '/simulation', icon: <Brain className="w-8 h-8 text-cyan-400" />, desc: 'Run failure chain what-if scenarios' },
  ]

  return (
    <div className="min-h-screen bg-[#050505] text-white p-4 md:p-8 relative overflow-hidden font-sans">
      {/* Background gradients */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-indigo-600/30 blur-[150px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-purple-600/30 blur-[150px] rounded-full pointer-events-none" />

      <div className="max-w-6xl mx-auto relative z-10">
        <header className="mb-8 md:mb-12 text-center">
          <h1 className="text-3xl md:text-5xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 mb-3 md:mb-4 tracking-tight">
            Repository Intelligence
          </h1>
          <p className="text-neutral-400 text-sm md:text-lg max-w-2xl mx-auto font-light">
            Deep dive into your codebase architecture, simulate failures, and detect dead code across the entire software system.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {cards.map((c, i) => (
            <Link key={i} to={c.path} className="group relative p-[1px] rounded-xl md:rounded-2xl overflow-hidden hover:scale-[1.02] transition-transform duration-300">
              <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent group-hover:from-indigo-500/50 group-hover:to-purple-500/50 transition-colors" />
              <div className="relative h-full bg-neutral-900/80 backdrop-blur-xl p-4 md:p-8 rounded-xl md:rounded-2xl border border-white/5 flex flex-col items-start gap-3 md:gap-4">
                <div className="p-2 md:p-3 bg-white/5 rounded-lg md:rounded-xl border border-white/10 group-hover:bg-white/10 transition-colors">
                  {c.icon}
                </div>
                <div>
                  <h3 className="text-base md:text-xl font-bold text-neutral-100 group-hover:text-white transition-colors">{c.title}</h3>
                  <p className="text-neutral-400 mt-2 text-xs md:text-sm leading-relaxed">{c.desc}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
