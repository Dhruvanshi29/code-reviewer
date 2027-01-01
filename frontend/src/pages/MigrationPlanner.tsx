import { useState } from 'react'
import { getMigrationPlan } from '../api/reviewApi'
import { Ask, Columns, FileLinks, Page, Result, Section } from '../components/Page'
import { useRequest } from '../hooks/useRequest'
import { useReviewStore, type FileEntry } from '../store/reviewStore'

interface Plan {
  affected_files: string[]
  migration_phases: Array<{ phase_number: number; name: string; description: string }>
  risk_assessment: string
  effort_estimation: string
  rollback_strategy: string
}

const EXAMPLES = ['Move from SQLite to PostgreSQL', 'Move from JavaScript to TypeScript', 'Split this into smaller services']
const load = (goal: string, files: FileEntry[]): Promise<Plan> => getMigrationPlan(goal, files)

export default function MigrationPlanner() {
  const files = useReviewStore((s) => s.files)
  const [goal, setGoal] = useState('')
  const request = useRequest(load)
  return (
    <Page title="Migration Planner" intro="Describe a big change and get a step-by-step plan for your files.">
      <Ask label="What do you want to move to?" value={goal} onChange={setGoal} onSubmit={(text) => request.run(text, files)} submit="Plan it" busy={request.busy} maxLength={500} examples={EXAMPLES} />
      <Result request={request} label="Planning the move">
        {(plan) => (
          <>
            <Section title="Steps">
              <ol className="max-w-3xl divide-y divide-neutral-800 border-y border-neutral-800">
                {plan.migration_phases.map((phase) => (
                  <li key={phase.phase_number} className="grid grid-cols-[2rem_1fr] gap-3 py-4">
                    <span className="text-lg font-bold text-neutral-400">{phase.phase_number}</span>
                    <div><h3 className="font-semibold text-white">{phase.name}</h3><p className="mt-1 max-w-prose text-neutral-300">{phase.description}</p></div>
                  </li>
                ))}
              </ol>
            </Section>
            <Columns>
              <Section title="What could go wrong"><p className="max-w-prose text-neutral-200">{plan.risk_assessment}</p></Section>
              <Section title="How to undo it"><p className="max-w-prose text-neutral-200">{plan.rollback_strategy}</p></Section>
              <Section title="Time and effort"><p className="max-w-prose text-neutral-200">{plan.effort_estimation}</p></Section>
              <Section title="Files to change"><FileLinks files={plan.affected_files} empty="None named." /></Section>
            </Columns>
          </>
        )}
      </Result>
    </Page>
  )
}
