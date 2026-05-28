import { motion } from 'framer-motion'
import type { ScoreBreakdown } from '../store/reviewStore'

interface Props {
  scores: ScoreBreakdown
  overallScore: number
}

const scoreLabels: { key: keyof ScoreBreakdown; label: string; icon: string }[] = [
  { key: 'bugs', label: 'Bug Detection', icon: '🐛' },
  { key: 'security', label: 'Security', icon: '🔒' },
  { key: 'performance', label: 'Performance', icon: '⚡' },
  { key: 'style', label: 'Code Style', icon: '✨' },
  { key: 'best_practices', label: 'Best Practices', icon: '📋' },
]

function getScoreColor(score: number): string {
  if (score >= 8) return 'from-emerald-500 to-green-400'
  if (score >= 6) return 'from-blue-500 to-indigo-400'
  if (score >= 4) return 'from-amber-500 to-yellow-400'
  return 'from-red-500 to-rose-400'
}

function getScoreLabel(score: number): string {
  if (score >= 8) return 'Excellent'
  if (score >= 6) return 'Good'
  if (score >= 4) return 'Fair'
  return 'Poor'
}

function getOverallBg(score: number): string {
  if (score >= 8) return 'from-emerald-50 to-green-50 border-emerald-100'
  if (score >= 6) return 'from-blue-50 to-indigo-50 border-blue-100'
  if (score >= 4) return 'from-amber-50 to-yellow-50 border-amber-100'
  return 'from-red-50 to-rose-50 border-red-100'
}

export default function ScoreCards({ scores, overallScore }: Props) {
  return (
    <div className="space-y-4">
      {/* Overall Score */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className={`rounded-2xl border bg-gradient-to-br p-5 ${getOverallBg(overallScore)}`}
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Overall Score</p>
            <p className="text-4xl font-black text-gray-800">
              {overallScore.toFixed(1)}
              <span className="text-lg text-gray-400 font-normal">/10</span>
            </p>
            <p className={`text-sm font-semibold mt-1 ${
              overallScore >= 8 ? 'text-emerald-600' :
              overallScore >= 6 ? 'text-blue-600' :
              overallScore >= 4 ? 'text-amber-600' : 'text-red-600'
            }`}>
              {getScoreLabel(overallScore)}
            </p>
          </div>

          {/* Confidence Meter / Circular gauge */}
          <div className="relative w-20 h-20">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth="8" />
              <motion.circle
                cx="40" cy="40" r="32"
                fill="none"
                stroke={overallScore >= 8 ? '#10b981' : overallScore >= 6 ? '#6366f1' : overallScore >= 4 ? '#f59e0b' : '#ef4444'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 32}`}
                initial={{ strokeDashoffset: 2 * Math.PI * 32 }}
                animate={{ strokeDashoffset: 2 * Math.PI * 32 * (1 - overallScore / 10) }}
                transition={{ duration: 1.5, ease: 'easeOut', delay: 0.2 }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xs font-bold text-gray-600">{Math.round(overallScore * 10)}%</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Score Breakdown */}
      <div className="space-y-3">
        {scoreLabels.map(({ key, label, icon }, i) => {
          const score = scores[key]
          const pct = `${(score / 10) * 100}%`
          return (
            <motion.div
              key={key}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 + i * 0.1, duration: 0.4 }}
              className="glass-card rounded-xl p-3"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-base">{icon}</span>
                  <span className="text-sm font-medium text-gray-700">{label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">{getScoreLabel(score)}</span>
                  <span className="text-sm font-bold text-gray-800">{score.toFixed(1)}</span>
                </div>
              </div>
              <div className="score-bar">
                <motion.div
                  className={`h-full rounded-full bg-gradient-to-r ${getScoreColor(score)}`}
                  initial={{ width: 0 }}
                  animate={{ width: pct }}
                  transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 + i * 0.1 }}
                />
              </div>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
