import { getOnboardingPlan } from '../api/reviewApi'
import { BulletList, Columns, FileLinks, Page, Result, Section } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'

interface Plan {
  learning_plan: Array<{ day: number; topics: string[] }>
  critical_files: string[]
  critical_services: string[]
  important_apis: string[]
  important_database_tables: string[]
  key_business_flows: string[]
}

const load = (files: Parameters<typeof getOnboardingPlan>[0]): Promise<Plan> => getOnboardingPlan(files)

export default function OnboardingDashboard() {
  const request = useAnalysis(load)
  return (
    <Page title="Onboarding Plan" intro="A first few days' reading plan for someone new to this project.">
      <Result request={request} label="Planning the first days">
        {(plan) => (
          <>
            <ol className="divide-y divide-neutral-800 border-y border-neutral-800">
              {plan.learning_plan.map((day) => (
                <li key={day.day} className="grid gap-2 py-5 sm:grid-cols-[6rem_1fr]">
                  <h2 className="text-base font-bold text-white">Day {day.day}</h2>
                  <BulletList items={day.topics} empty="Nothing planned." />
                </li>
              ))}
            </ol>
            <Columns>
              <Section title="Read these files first"><FileLinks files={plan.critical_files} empty="None picked." /></Section>
              <Section title="What the project does"><BulletList items={plan.key_business_flows} empty="None found." /></Section>
              <Section title="Services"><BulletList items={plan.critical_services} empty="None found." /></Section>
              <Section title="APIs"><BulletList items={plan.important_apis} empty="None found." /></Section>
              <Section title="Database tables"><BulletList items={plan.important_database_tables} empty="None found." /></Section>
            </Columns>
          </>
        )}
      </Result>
    </Page>
  )
}
