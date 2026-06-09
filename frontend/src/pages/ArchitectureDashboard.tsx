export default function ArchitectureDashboard() {
  return (
    <div className="min-h-screen bg-neutral-950 text-white p-8">
      <h1 className="text-3xl font-bold mb-8">Architecture & Evolution Dashboard</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
        <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl">
          <h2 className="text-xl font-semibold mb-4 text-purple-400">Architecture Weak Points</h2>
          <ul className="list-disc list-inside space-y-2 text-neutral-300">
            <li>auth_service (High Coupling)</li>
            <li>database_connector (Scalability Risk)</li>
          </ul>
        </div>
        
        <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl">
          <h2 className="text-xl font-semibold mb-4 text-blue-400">Scalability Risks</h2>
          <ul className="list-disc list-inside space-y-2 text-neutral-300">
            <li>Single point of failure in DB</li>
            <li>Synchronous external API calls</li>
          </ul>
        </div>
      </div>

      <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl mb-8">
        <h2 className="text-xl font-semibold mb-4 text-green-400">Maintainability Analysis</h2>
        <p className="text-neutral-300">
          The codebase is generally well structured, but the authentication layer lacks separation of concerns.
        </p>
      </div>

      <div className="bg-neutral-900 border border-neutral-800 p-6 rounded-xl mb-8">
        <h2 className="text-2xl font-bold mb-6 text-yellow-400">Strategic Engineering Roadmap</h2>
        <div className="space-y-4">
          <div className="flex border-l-2 border-yellow-500/50 pl-4">
            <div className="w-24 font-semibold text-neutral-400">Month 1</div>
            <div className="flex-1">Decouple authentication logic</div>
          </div>
          <div className="flex border-l-2 border-yellow-500/50 pl-4">
            <div className="w-24 font-semibold text-neutral-400">Month 2</div>
            <div className="flex-1">Extract payment processing into isolated service</div>
          </div>
          <div className="flex border-l-2 border-yellow-500/50 pl-4">
            <div className="w-24 font-semibold text-neutral-400">Month 3</div>
            <div className="flex-1">Introduce Redis caching layer</div>
          </div>
        </div>
      </div>

    </div>
  )
}
