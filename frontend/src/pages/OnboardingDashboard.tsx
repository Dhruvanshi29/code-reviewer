import { useEffect, useState } from 'react'
import { BrainCircuit, BookOpen, Database, Map } from 'lucide-react'
import { getOnboardingPlan } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

export default function OnboardingDashboard() {
  const [loading, setLoading] = useState(true)
  const [plan, setPlan] = useState<any>(null)

  const { files } = useReviewStore()

  useEffect(() => {
    getOnboardingPlan(files)
      .then(data => {
        setPlan(data)
        setLoading(false)
      })
      .catch(err => {
        console.error(err)
        setLoading(false)
      })
  }, [files])

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <div className="text-center animate-pulse">
          <BrainCircuit className="w-12 h-12 text-emerald-500 mx-auto mb-4 animate-pulse" />
          <h2 className="text-xl font-semibold text-neutral-300">Generating Learning Plan...</h2>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8 h-full overflow-y-auto">
      <div className="mb-8 border-b border-neutral-800 pb-6">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-emerald-400 to-teal-500 bg-clip-text text-transparent flex items-center gap-3">
          <BrainCircuit className="w-8 h-8 text-emerald-400" />
          Team Onboarding Assistant
        </h1>
        <p className="text-neutral-400 mt-2">AI-generated Day 1-3 learning plans for new engineers.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {plan?.learning_plan.map((dayPlan: any, idx: number) => (
          <div key={idx} className="bg-neutral-900/50 border border-emerald-900/50 rounded-xl p-6 shadow-lg shadow-emerald-900/10">
            <h3 className="text-xl font-semibold text-emerald-400 mb-4 flex items-center gap-2">
              <BookOpen className="w-5 h-5" /> Day {dayPlan.day}
            </h3>
            <ul className="space-y-3">
              {dayPlan.topics.map((topic: string, tIdx: number) => (
                <li key={tIdx} className="flex items-start gap-2 text-neutral-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 flex-shrink-0"></span>
                  {topic}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-6">
           <h3 className="text-lg font-semibold text-neutral-200 mb-4 flex items-center gap-2">
              <Map className="w-5 h-5 text-indigo-400" /> Critical Services
           </h3>
           <div className="flex flex-wrap gap-2">
             {plan?.critical_services.map((s: string, idx: number) => (
               <span key={idx} className="px-3 py-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 rounded-lg text-sm">{s}</span>
             ))}
           </div>
        </div>
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-xl p-6">
           <h3 className="text-lg font-semibold text-neutral-200 mb-4 flex items-center gap-2">
              <Database className="w-5 h-5 text-orange-400" /> Database Entities
           </h3>
           <div className="flex flex-wrap gap-2">
             {plan?.important_database_tables.map((t: string, idx: number) => (
               <span key={idx} className="px-3 py-1.5 bg-orange-500/10 border border-orange-500/20 text-orange-300 rounded-lg text-sm">{t}</span>
             ))}
           </div>
        </div>
      </div>
    </div>
  )
}
