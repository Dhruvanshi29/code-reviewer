import { getEngineeringTimeline } from '../api/reviewApi'
import { Page, Result } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'

interface Timeline {
  evolution_summary: string
  snapshots: Array<{ month: string; health_score: number; risk_score: number }>
}

const load = (): Promise<Timeline> => getEngineeringTimeline('https://github.com/current/repo')

export default function EngineeringTimeline() {
  const request = useAnalysis(load)
  return (
    <Page title="Engineering Timeline" intro="How a project's health and risk change from month to month.">
      <Result request={request} label="Building the timeline">
        {(data) => (
          <>
            <p className="max-w-prose text-neutral-200">{data.evolution_summary}</p>
            <table className="w-full max-w-2xl text-left">
              <thead className="text-sm text-neutral-400"><tr><th className="py-2 font-medium">Month</th><th className="py-2 text-right font-medium">Health</th><th className="py-2 text-right font-medium">Risk</th></tr></thead>
              <tbody className="divide-y divide-neutral-800 border-y border-neutral-800">
                {data.snapshots.map((s) => <tr key={s.month}><th className="py-3 font-semibold text-white">{s.month}</th><td className="py-3 text-right">{s.health_score}</td><td className="py-3 text-right">{s.risk_score}</td></tr>)}
              </tbody>
            </table>
          </>
        )}
      </Result>
    </Page>
  )
}
