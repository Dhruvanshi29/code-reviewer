import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useReviewStore } from '../store/reviewStore'
import { applyFix } from '../api/reviewApi'
import { getErrorMessage } from '../lib/errors'

type Filter = 'All' | 'High' | 'Medium' | 'Low'

const categoryColors: Record<string, string> = {
  Security: 'from-red-500 to-rose-500',
  Bugs: 'from-orange-500 to-amber-500',
  Performance: 'from-violet-500 to-purple-500',
  Style: 'from-blue-500 to-indigo-500',
  'Best Practices': 'from-emerald-500 to-teal-500',
}

const categoryBg: Record<string, string> = {
  Security: 'bg-red-50 border-red-100',
  Bugs: 'bg-amber-50 border-amber-100',
  Performance: 'bg-violet-50 border-violet-100',
  Style: 'bg-blue-50 border-blue-100',
  'Best Practices': 'bg-emerald-50 border-emerald-100',
}

const categoryBgDark: Record<string, string> = {
  Security: 'bg-red-950/30 border-red-900/30',
  Bugs: 'bg-amber-950/30 border-amber-900/30',
  Performance: 'bg-violet-950/30 border-violet-900/30',
  Style: 'bg-blue-950/30 border-blue-900/30',
  'Best Practices': 'bg-emerald-950/30 border-emerald-900/30',
}

const categoryDot: Record<string, string> = {
  Security: 'bg-red-500',
  Bugs: 'bg-amber-500',
  Performance: 'bg-violet-500',
  Style: 'bg-blue-500',
  'Best Practices': 'bg-emerald-500',
}

const FILTERS: Filter[] = ['All', 'High', 'Medium', 'Low']

const filterColors: Record<Filter, string> = {
  All: 'from-primary-500 to-violet-500',
  High: 'from-red-500 to-rose-500',
  Medium: 'from-amber-400 to-orange-500',
  Low: 'from-emerald-400 to-teal-500',
}

interface Props {
  onIssueClick?: (line: number) => void
  onFixReady?: () => void
}

export default function IssuesList({ onIssueClick, onFixReady }: Props) {
  const { review, code, isFixing, setFixedCode, setFixing, setShowComparison, setError, highlightLine, darkMode } = useReviewStore()
  const [filter, setFilter] = useState<Filter>('All')
  const [fixing, setFixingIssue] = useState<object | null>(null)

  if (!review) return null

  const filtered = filter === 'All'
    ? review.issues
    : review.issues.filter(i => i.severity === filter)

  const counts: Record<Filter, number> = {
    All: review.issues.length,
    High: review.issues.filter(i => i.severity === 'High').length,
    Medium: review.issues.filter(i => i.severity === 'Medium').length,
    Low: review.issues.filter(i => i.severity === 'Low').length,
  }

  const handleApplyFix = async (issue: (typeof review.issues)[0], e: React.MouseEvent) => {
    e.stopPropagation()
    setFixing(true)
    setFixingIssue(issue)
    setError(null)
    try {
      const fixed = await applyFix(code, issue)
      setFixedCode(fixed)
      setShowComparison(true)
      onFixReady?.()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setFixing(false)
      setFixingIssue(null)
    }
  }

  return (
    <div className="space-y-3">
      {/* Header + filter pills */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className={`text-sm font-semibold uppercase tracking-wider ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
          Issues Found
        </h3>
        <div className="flex items-center gap-1.5 flex-wrap">
          {FILTERS.map(f => (
            <button
              key={f}
              id={`filter-${f.toLowerCase()}-btn`}
              onClick={() => setFilter(f)}
              className={`relative text-xs font-semibold px-3 py-1.5 rounded-full transition-all duration-200 ${
                filter === f
                  ? `text-white bg-gradient-to-r ${filterColors[f]} shadow-sm`
                  : darkMode
                    ? 'text-gray-400 bg-gray-800 hover:bg-gray-700'
                    : 'text-gray-500 bg-gray-100 hover:bg-gray-200'
              }`}
            >
              {f}
              {counts[f] > 0 && (
                <span className={`ml-1 ${filter === f ? 'opacity-80' : 'opacity-60'}`}>
                  ({counts[f]})
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* No results for filter */}
      {filtered.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={`text-center py-8 rounded-xl ${darkMode ? 'bg-gray-800/40' : 'bg-gray-50'}`}
        >
          <p className="text-2xl mb-2">✅</p>
          <p className={`text-sm font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
            {filter === 'All' ? 'No issues found' : `No ${filter.toLowerCase()} severity issues`}
          </p>
        </motion.div>
      )}

      {/* Issue cards */}
      <AnimatePresence mode="popLayout">
        {filtered.map((issue, index) => {
          const isHighlighted = highlightLine === issue.line
          return (
            <motion.div
              key={`${issue.line}-${issue.category}-${index}`}
              layout
              initial={{ opacity: 0, x: 20, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -20, scale: 0.97 }}
              transition={{ delay: index * 0.06, duration: 0.3 }}
              onClick={() => onIssueClick?.(issue.line)}
              className={`rounded-xl border p-4 cursor-pointer transition-all duration-200 ${
                isHighlighted
                  ? 'ring-2 ring-primary-400 ring-offset-1 shadow-lg shadow-primary-100'
                  : ''
              } ${
                darkMode
                  ? categoryBgDark[issue.category] || 'bg-gray-800/30 border-gray-700/30'
                  : categoryBg[issue.category] || 'bg-gray-50 border-gray-100'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${categoryDot[issue.category] || 'bg-gray-400'}`} />
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full bg-gradient-to-r ${categoryColors[issue.category] || 'from-gray-400 to-gray-500'} text-white`}>
                      {issue.category}
                    </span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      issue.severity === 'High' ? 'badge-high' :
                      issue.severity === 'Medium' ? 'badge-medium' : 'badge-low'
                    }`}>
                      {issue.severity}
                    </span>
                    <button
                      className={`text-xs font-mono px-2 py-0.5 rounded-md transition-colors ${
                        darkMode
                          ? 'bg-gray-700 text-primary-400 hover:bg-primary-900/40'
                          : 'bg-white text-primary-600 hover:bg-primary-50'
                      } border border-current/20`}
                      onClick={(e) => { e.stopPropagation(); onIssueClick?.(issue.line) }}
                      title="Jump to line in editor"
                    >
                      ↗ L{issue.line}
                    </button>
                  </div>
                  <p className={`text-sm font-medium mb-1.5 ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    {issue.problem}
                  </p>
                  <p className={`text-xs leading-relaxed ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                    💡 {issue.suggestion}
                  </p>
                </div>
                <button
                  id={`apply-fix-${index}`}
                  onClick={(e) => handleApplyFix(issue, e)}
                  disabled={isFixing}
                  className={`flex-shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${
                    darkMode
                      ? 'bg-gray-700 border border-gray-600 text-primary-400 hover:bg-primary-900/40'
                      : 'bg-white border border-gray-200 text-primary-600 hover:bg-primary-50 hover:border-primary-200'
                  }`}
                >
                  {fixing === issue ? 'Fixing…' : 'Fix'}
                </button>
              </div>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
