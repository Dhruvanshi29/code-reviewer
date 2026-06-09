import { useState } from 'react'
import { Rocket } from 'lucide-react'

export default function DemoSelector() {
  const [loading, setLoading] = useState(false)

  const loadDemo = () => {
    setLoading(true)
    // Simulate loading a massive repository
    setTimeout(() => {
      setLoading(false)
      alert("Demo Repository 'E-Commerce Platform' loaded successfully. Navigate to Architecture or Executive dashboards to view results.")
    }, 1500)
  }

  return (
    <div className="bg-gradient-to-r from-primary-900 to-purple-900 p-6 rounded-2xl border border-primary-500/30 flex items-center justify-between">
      <div>
        <h3 className="text-xl font-bold text-white mb-2">Portfolio Ready Mode</h3>
        <p className="text-primary-200 text-sm max-w-md">
          Instantly load a pre-analyzed demo repository containing security vulnerabilities, technical debt, and an architecture evolution plan.
        </p>
      </div>
      <button 
        onClick={loadDemo}
        disabled={loading}
        className="flex items-center gap-2 bg-primary-500 hover:bg-primary-600 text-white px-6 py-3 rounded-xl font-semibold transition-all disabled:opacity-50"
      >
        <Rocket size={20} />
        {loading ? "Loading Demo..." : "Load Demo Repository"}
      </button>
    </div>
  )
}
