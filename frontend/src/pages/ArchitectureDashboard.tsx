import { getArchitecture, getRoadmap } from '../api/reviewApi'
import { BulletList, Columns, FileLinks, Page, Result, Section } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'

const PLANS = [
  ['refactoring_roadmap', 'Clean up the code'],
  ['scalability_roadmap', 'Get ready to grow'],
  ['engineering_roadmap', 'Improve how the team works'],
] as const

export default function ArchitectureDashboard() {
  const analysis = useAnalysis(getArchitecture)
  const roadmap = useAnalysis(getRoadmap)
  return (
    <Page title="Architecture" intro="How well the project is put together, where it is weak, and what to improve next.">
      <Result request={analysis} label="Studying how the project fits together">
        {(data) => (
          <>
            <p className="max-w-prose text-lg text-neutral-200">{data.maintainability_analysis}</p>
            <Section title="What to change"><BulletList items={data.recommendations} empty="Nothing to change." /></Section>
            <Columns>
              <Section title="Weakest parts"><FileLinks files={data.weakest_modules} empty="None found." /></Section>
              <Section title="Files that are hard to separate"><FileLinks files={data.tightly_coupled_files} empty="None found." /></Section>
            </Columns>
            <Section title="What breaks as it grows"><BulletList items={data.scalability_risks} empty="None found." /></Section>
          </>
        )}
      </Result>
      <Result request={roadmap} label="Drafting a plan">
        {(data) => (
          <Section title="Suggested plan">
            <p className="max-w-prose text-neutral-200">{data.future_plan}</p>
            {PLANS.map(([key, title]) => data[key].length > 0 && (
              <div key={key} className="mt-6 max-w-3xl">
                <h3 className="font-semibold text-white">{title}</h3>
                <ol className="mt-2 divide-y divide-neutral-800 border-y border-neutral-800">
                  {data[key].map((step, i) => (
                    <li key={i} className="grid gap-1 py-3 sm:grid-cols-[8rem_1fr]"><span className="text-neutral-400">{step.month}</span><span className="text-neutral-200">{step.goal}</span></li>
                  ))}
                </ol>
              </div>
            ))}
          </Section>
        )}
      </Result>
    </Page>
  )
}
