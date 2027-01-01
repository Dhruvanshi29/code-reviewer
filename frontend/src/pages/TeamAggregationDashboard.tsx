import { aggregateByTeam } from '../api/reviewApi'
import { BulletList, Facts, Page, Result } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'
import type { FileEntry } from '../store/reviewStore'

/** Example split by file name, because files are not linked to real teams. */
const teamFor = (name: string) =>
  /payment|invoice|billing/.test(name) ? 'Payment Team'
    : /auth|jwt|user/.test(name) ? 'Auth Team'
    : /database|utils|config/.test(name) ? 'Core Team'
    : 'Platform Team'

const load = (files: FileEntry[]) => aggregateByTeam(files, Object.fromEntries(files.map((f) => [f.name, teamFor(f.name)])))

export default function TeamAggregationDashboard() {
  const request = useAnalysis(load)
  return (
    <Page title="Team Overview" intro="Risk and health for each team's files.">
      <Result request={request} label="Grouping files by team">
        {(data) => (
          <ul className="space-y-3">
            {data.teams.map((team) => (
              <li key={team.team_name} className="panel space-y-4 p-4 md:p-5">
                <h2 className="text-base font-semibold text-white">{team.team_name}</h2>
                <Facts items={[['Risk', `${team.risk_score} of 100`], ['Health', `${team.health_score.toFixed(1)} of 10`], ['Files', team.files.length], ['Critical', team.critical_issues], ['High', team.high_issues]]} />
                <BulletList items={team.top_issues} empty="No issues." />
              </li>
            ))}
          </ul>
        )}
      </Result>
    </Page>
  )
}
