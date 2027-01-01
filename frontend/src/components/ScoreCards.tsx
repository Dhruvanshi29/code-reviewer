import type { ScoreBreakdown } from '../store/reviewStore'
import { scoreBar, scoreText, scoreWord } from '../lib/score'

const PARTS: Array<[keyof ScoreBreakdown, string]> = [
  ['bugs', 'Bugs'],
  ['security', 'Security'],
  ['performance', 'Performance'],
  ['style', 'Style'],
  ['best_practices', 'Best practices'],
]

export default function ScoreCards({ scores, overallScore }: { scores: ScoreBreakdown; overallScore: number }) {
  return (
    <section aria-label="Scores">
      <p className="flex items-baseline gap-2">
        <span className="text-4xl font-bold text-white">{overallScore.toFixed(1)}</span>
        <span className="text-neutral-400">out of 10</span>
        <span className={`ml-auto font-semibold ${scoreText(overallScore)}`}>{scoreWord(overallScore)}</span>
      </p>
      <dl className="mt-4 space-y-2.5">
        {PARTS.map(([key, label]) => (
          <div key={key} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3 text-sm">
            <dt className="text-neutral-300">{label}</dt>
            <dd className="h-1.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden="true">
              <div className={`h-full rounded-full ${scoreBar(scores[key])}`} style={{ width: `${scores[key] * 10}%` }} />
            </dd>
            <dd className="text-right font-semibold text-white">{scores[key].toFixed(1)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
