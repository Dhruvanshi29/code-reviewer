import { analyzeTrends } from '../api/reviewApi'
import { BulletList, Columns, Facts, Page, Result, Section } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'

// The app does not store past scans, so the page shows this example history.
const EXAMPLE_HISTORY = [
  {
    scan_id: "scan-001",
    date: "2024-01-01",
    risk_score: 85,
    health_score: 4.5,
    critical_issues: 5,
    high_issues: 12,
    medium_issues: 18,
    low_issues: 25
  },
  {
    scan_id: "scan-002",
    date: "2024-01-15",
    risk_score: 78,
    health_score: 5.2,
    critical_issues: 3,
    high_issues: 10,
    medium_issues: 15,
    low_issues: 22
  },
  {
    scan_id: "scan-003",
    date: "2024-02-01",
    risk_score: 72,
    health_score: 6.1,
    critical_issues: 2,
    high_issues: 8,
    medium_issues: 12,
    low_issues: 20
  }
]

const load = () => analyzeTrends(EXAMPLE_HISTORY)
const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`

export default function TrendAnalysisDashboard() {
  const request = useAnalysis(load)
  return (
    <Page title="Trend Analysis" intro="Whether a project is getting healthier from scan to scan.">
      <Result request={request} label="Comparing scans">
        {(data) => (
          <>
            <Facts items={[
              ['Overall', data.trend_summary.overall_improvement],
              ['Risk score', signed(data.trend_summary.risk_score_change)],
              ['Health score', signed(Number(data.trend_summary.health_score_change.toFixed(1)))],
              ['Issues fixed', data.trend_summary.issue_reduction],
              ['Period', data.trend_summary.time_period],
            ]} />
            <Section title="By area"><Facts items={data.health_trends.map((t) => [t.metric.replace(/_/g, ' '), `${t.current.toFixed(1)} (${t.change})`])} /></Section>
            <Columns>
              <Section title="Better"><BulletList items={data.improvement_areas} empty="Nothing improved." /></Section>
              <Section title="Worse"><BulletList items={data.regression_areas} empty="Nothing got worse." /></Section>
            </Columns>
            <Section title="What to do next"><BulletList items={data.predictions.recommendations} empty="Nothing." /></Section>
          </>
        )}
      </Result>
    </Page>
  )
}
