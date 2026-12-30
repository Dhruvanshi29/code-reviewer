import type { ReactNode } from 'react'
import { getArchitecture, getRoadmap } from '../api/reviewApi'
import { AnalysisLoading } from '../components/AnalysisShell'
import { useAnalysis } from '../hooks/useAnalysis'

function Card({ title, color, children }: { title: string; color: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-neutral-800 bg-neutral-900 p-4 md:p-6">
      <h2 className={`mb-3 text-lg font-semibold md:text-xl ${color}`}>{title}</h2>
      {children}
    </section>
  )
}

function List({ items, empty }: { items: string[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-neutral-400">{empty}</p>
  return (
    <ul className="list-inside list-disc space-y-2 break-words text-sm text-neutral-300 md:text-base">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  )
}

export default function ArchitectureDashboard() {
  const analysis = useAnalysis(getArchitecture)
  const roadmap = useAnalysis(getRoadmap)
  const steps = roadmap
    ? [...roadmap.refactoring_roadmap, ...roadmap.scalability_roadmap, ...roadmap.engineering_roadmap]
    : []

  return (
    <div className="p-4 text-white md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <h1 className="text-2xl font-bold md:text-3xl">Architecture</h1>

        {!analysis ? <AnalysisLoading label="Analyzing architecture…" /> : (
          <>
            <Card title="Maintainability" color="text-green-400">
              <p className="text-neutral-300">{analysis.maintainability_analysis}</p>
            </Card>
            <div className="grid gap-6 md:grid-cols-2">
              <Card title="Weakest modules" color="text-purple-400"><List items={analysis.weakest_modules} empty="None found." /></Card>
              <Card title="Tightly coupled files" color="text-pink-400"><List items={analysis.tightly_coupled_files} empty="None found." /></Card>
              <Card title="Scalability risks" color="text-blue-400"><List items={analysis.scalability_risks} empty="None found." /></Card>
              <Card title="Recommendations" color="text-emerald-400"><List items={analysis.recommendations} empty="None." /></Card>
            </div>
          </>
        )}

        {!roadmap ? <AnalysisLoading label="Drafting a roadmap…" /> : (
          <Card title="Suggested roadmap" color="text-yellow-400">
            <p className="mb-5 text-sm text-neutral-300 md:text-base">{roadmap.future_plan}</p>
            <ol className="space-y-3">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-3 border-l-2 border-yellow-500/50 pl-4 text-sm md:text-base">
                  <span className="w-20 flex-shrink-0 font-semibold text-neutral-400 md:w-24">{step.month}</span>
                  <span>{step.goal}</span>
                </li>
              ))}
            </ol>
          </Card>
        )}
      </div>
    </div>
  )
}
