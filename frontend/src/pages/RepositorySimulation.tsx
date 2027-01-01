import { useState } from 'react'
import { simulateFailure } from '../api/reviewApi'
import { Ask, Empty, Page, Result, Section } from '../components/Page'
import { useRequest } from '../hooks/useRequest'
import { useReviewStore } from '../store/reviewStore'

const EXAMPLES = ['The database goes down', 'A third-party API times out', 'Traffic grows ten times']

export default function RepositorySimulation() {
  const files = useReviewStore((s) => s.files)
  const [scenario, setScenario] = useState('')
  const request = useRequest(simulateFailure)
  return (
    <Page title="Failure Simulation" intro="Describe something going wrong and see what would happen next. Nothing is really run or broken.">
      <Ask label="What goes wrong?" value={scenario} onChange={setScenario} onSubmit={(text) => request.run(files, text)} submit="Simulate" busy={request.busy} maxLength={2000} examples={EXAMPLES} />
      <Result request={request} label="Working through what would happen">
        {(data) => (
          <>
            <Section title="How bad it gets"><p className="max-w-prose text-neutral-200">{data.impact_level}</p></Section>
            <Section title="What happens, in order">
              {data.failure_chain.length ? (
                <ol className="max-w-prose list-decimal space-y-3 pl-6 text-neutral-200 marker:font-semibold marker:text-neutral-400">
                  {data.failure_chain.map((step, i) => <li key={i} className="pl-1">{step}</li>)}
                </ol>
              ) : <Empty>Nothing else would fail.</Empty>}
            </Section>
          </>
        )}
      </Result>
    </Page>
  )
}
