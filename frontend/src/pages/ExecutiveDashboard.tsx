import { getTechnicalDebt, type TechnicalDebt } from '../api/reviewApi'
import { BulletList, Meters, Page, Result, Section } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'
import { scoreBar, scoreText, scoreWord } from '../lib/score'

const PARTS: Array<[keyof Omit<TechnicalDebt, 'top_issues'>, string]> = [
  ['security_score', 'Security'],
  ['maintainability_score', 'Maintainability'],
  ['code_quality_score', 'Code quality'],
  ['complexity_score', 'Simplicity'],
  ['testability_score', 'Testability'],
]

export default function ExecutiveDashboard() {
  const request = useAnalysis(getTechnicalDebt)
  return (
    <Page title="Health Scores" intro="The AI's estimate of how healthy this project is. 10 is best.">
      <Result request={request} label="Scoring your project">
        {(debt) => {
          const parts = PARTS.map(([key, name]) => ({ key, label: name, value: debt[key] })).sort((a, b) => a.value - b.value)
          return (
            <>
              <p className="flex items-baseline gap-3">
                <span className="text-6xl font-bold text-white">{debt.overall_health_score.toFixed(1)}</span>
                <span className="text-neutral-300">out of 10</span>
                <span className={`font-semibold ${scoreText(debt.overall_health_score)}`}>{scoreWord(debt.overall_health_score)}</span>
              </p>
              <Section title="Weakest areas first">
                <div className="max-w-3xl">
                  <Meters max={10} color={scoreBar} format={(v) => v.toFixed(1)} items={parts} />
                </div>
              </Section>
              <Section title="What is holding it back"><BulletList items={debt.top_issues} empty="Nothing stands out." /></Section>
            </>
          )
        }}
      </Result>
    </Page>
  )
}
