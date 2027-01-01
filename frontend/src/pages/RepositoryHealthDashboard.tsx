import { getRepositoryHealth } from '../api/reviewApi'
import { Meters, Page, Result, Section } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'
import { scoreBar, scoreText, scoreWord } from '../lib/score'

interface Health {
  security_score: number
  architecture_score: number
  performance_score: number
  maintainability_score: number
  engineering_health_score: number
  historical_trend: string
}

const PARTS: Array<[keyof Omit<Health, 'historical_trend'>, string]> = [
  ['security_score', 'Security'],
  ['architecture_score', 'Architecture'],
  ['performance_score', 'Performance'],
  ['maintainability_score', 'Maintainability'],
]

const load = (files: Parameters<typeof getRepositoryHealth>[0]): Promise<Health> => getRepositoryHealth(files)

export default function RepositoryHealthDashboard() {
  const request = useAnalysis(load)
  return (
    <Page title="Repository Health" intro="A quick score for the whole project. 10 is best.">
      <Result request={request} label="Scoring your project">
        {(health) => (
          <>
            <p className="flex items-baseline gap-3">
              <span className="text-6xl font-bold text-white">{health.engineering_health_score.toFixed(1)}</span>
              <span className="text-neutral-300">out of 10</span>
              <span className={`font-semibold ${scoreText(health.engineering_health_score)}`}>{scoreWord(health.engineering_health_score)}</span>
            </p>
            <Section title="By area">
              <div className="max-w-3xl">
                <Meters max={10} color={scoreBar} format={(v) => v.toFixed(1)} items={PARTS.map(([key, label]) => ({ key, label, value: health[key] }))} />
              </div>
            </Section>
          </>
        )}
      </Result>
    </Page>
  )
}
