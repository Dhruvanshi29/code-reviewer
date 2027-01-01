import { getRiskHeatmap } from '../api/reviewApi'
import { FileLinks, Page, Result, Severity } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'

interface Heatmap {
  critical_files: string[]
  high_risk_files: string[]
  medium_risk_files: string[]
  low_risk_files: string[]
}

const load = (files: Parameters<typeof getRiskHeatmap>[0]): Promise<Heatmap> => getRiskHeatmap(files)

const LEVELS: Array<[string, keyof Heatmap]> = [
  ['Critical', 'critical_files'],
  ['High', 'high_risk_files'],
  ['Medium', 'medium_risk_files'],
  ['Low', 'low_risk_files'],
]

export default function RiskHeatmap() {
  const heatmap = useAnalysis(load)
  return (
    <Page title="Risk Heatmap" intro="The files that stand out, sorted by how risky they look. Start at the top.">
      <Result request={heatmap} label="Sorting files by risk">
        {(data) => (
          <div className="divide-y divide-neutral-800 border-y border-neutral-800">
            {LEVELS.map(([level, key], i) => {
              // The AI sometimes lists a file twice, so keep its worst level only.
              const worse = LEVELS.slice(0, i).flatMap(([, k]) => data[k])
              const files = [...new Set(data[key])].filter((file) => !worse.includes(file))
              return (
              <section key={level} className="grid gap-3 py-5 sm:grid-cols-[10rem_1fr]">
                <h2 className="flex items-start gap-2 text-base text-neutral-300"><Severity level={level} /> {files.length} {files.length === 1 ? 'file' : 'files'}</h2>
                <FileLinks files={files} empty="No files here." />
              </section>
              )
            })}
          </div>
        )}
      </Result>
    </Page>
  )
}
