import { Link } from 'react-router-dom'
import { listWorkflows } from '../api/reviewApi'
import { Page, Result, Section } from '../components/Page'
import { WorkflowHistory } from '../components/WorkflowConsole'
import { useAnalysis } from '../hooks/useRequest'
import { WORKFLOWS } from '../lib/workflows'

const load = () => listWorkflows({ limit: 40 })

export default function WorkflowMonitor() {
  const request = useAnalysis(load)
  return (
    <Page title="Workflows" intro="Longer jobs that run in steps. Some wait for your approval before they finish.">
      <ul className="divide-y divide-neutral-800 border-y border-neutral-800">
        {Object.values(WORKFLOWS).map((w) => (
          <li key={w.path} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div><h2 className="text-base font-semibold text-white">{w.title}</h2><p className="mt-1 max-w-prose text-neutral-300">{w.description}</p></div>
            <Link to={w.path} className="btn-secondary tap">Open</Link>
          </li>
        ))}
      </ul>
      <Section title="Past runs"><Result request={request} label="Loading past runs">{(workflows) => <WorkflowHistory workflows={workflows} />}</Result></Section>
    </Page>
  )
}
