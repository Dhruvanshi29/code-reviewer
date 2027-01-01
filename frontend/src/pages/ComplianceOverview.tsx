import { Link } from 'react-router-dom'
import { getSecurityOverview } from '../api/reviewApi'
import { BulletList, Facts, Page, Result, Section } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'
import type { FileEntry } from '../store/reviewStore'

const CHECKS: Record<string, string> = {
  container: 'Container settings', dependency: 'Known problems in packages', iac: 'Cloud and server settings', license: 'Package licenses',
  policy: 'Your policies', prompt_injection: 'Text that tries to trick an AI', sbom: 'List of packages used', secret: 'Leaked passwords and keys',
}

const load = (files: FileEntry[]) => getSecurityOverview(files)

export default function ComplianceOverview() {
  const request = useAnalysis(load)
  return (
    <Page title="Compliance" intro="A summary of the security checks for a report or an audit.">
      <Result request={request} label="Running the checks">
        {(data) => (
          <>
            <Facts items={[
              ['Security findings', data.overview.total_findings],
              ['Failed policies', data.overview.policy_failures],
              ['Packages listed', data.sbom?.components?.length ?? 0],
              ['Secrets hidden before analysis', Object.values(data.redaction_summary ?? {}).reduce((sum, n) => sum + n, 0)],
            ]} />
            <Link to="/security-center" className="btn-secondary tap">Open Security Center</Link>
            <Section title="Checks that ran"><BulletList items={data.overview.scans_run.map((s) => CHECKS[s] ?? s.replace(/_/g, ' '))} empty="None." /></Section>
          </>
        )}
      </Result>
    </Page>
  )
}
