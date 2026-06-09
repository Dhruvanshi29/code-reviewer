export default function ExecutiveDashboard() {
  return (
    <div className="min-h-screen bg-neutral-950 text-white p-8">
      <h1 className="text-3xl font-bold mb-8">Executive Engineering Dashboard</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl flex flex-col justify-center items-center">
          <h2 className="text-lg font-semibold mb-2 text-neutral-400">Overall Health Score</h2>
          <div className="text-6xl font-bold text-green-500">6.8</div>
        </div>
        
        <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl flex flex-col justify-center items-center">
          <h2 className="text-lg font-semibold mb-2 text-neutral-400">Maintainability</h2>
          <div className="text-4xl font-bold text-blue-500">7.5</div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl flex flex-col justify-center items-center">
          <h2 className="text-lg font-semibold mb-2 text-neutral-400">Code Quality</h2>
          <div className="text-4xl font-bold text-purple-500">8.0</div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl flex flex-col justify-center items-center">
          <h2 className="text-lg font-semibold mb-2 text-neutral-400">Complexity</h2>
          <div className="text-4xl font-bold text-yellow-500">6.5</div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl flex flex-col justify-center items-center">
          <h2 className="text-lg font-semibold mb-2 text-neutral-400">Testability</h2>
          <div className="text-4xl font-bold text-red-500">5.0</div>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl flex flex-col justify-center items-center">
          <h2 className="text-lg font-semibold mb-2 text-neutral-400">Security</h2>
          <div className="text-4xl font-bold text-emerald-500">7.0</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
        <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl">
          <h2 className="text-xl font-semibold mb-4 text-orange-400">Top Technical Debt Issues</h2>
          <ol className="list-decimal list-inside space-y-2 text-neutral-300">
            <li>Missing Unit Tests in core modules</li>
            <li>Duplicate Business Logic in handlers</li>
            <li>Large Service Classes</li>
            <li>Hardcoded Secrets in config</li>
            <li>Circular Imports in utilities</li>
          </ol>
        </div>
        
        <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl">
          <h2 className="text-xl font-semibold mb-4 text-red-400">Agent Findings Summary</h2>
          <ul className="space-y-3">
            <li className="flex justify-between items-center bg-neutral-950 p-3 rounded border border-neutral-800">
              <span className="font-semibold text-neutral-300">Security Vulnerabilities</span>
              <span className="bg-red-500/20 text-red-500 px-2 py-1 rounded text-sm">3 High</span>
            </li>
            <li className="flex justify-between items-center bg-neutral-950 p-3 rounded border border-neutral-800">
              <span className="font-semibold text-neutral-300">Performance Bottlenecks</span>
              <span className="bg-yellow-500/20 text-yellow-500 px-2 py-1 rounded text-sm">5 Medium</span>
            </li>
            <li className="flex justify-between items-center bg-neutral-950 p-3 rounded border border-neutral-800">
              <span className="font-semibold text-neutral-300">Code Smells</span>
              <span className="bg-blue-500/20 text-blue-500 px-2 py-1 rounded text-sm">12 Low</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}
