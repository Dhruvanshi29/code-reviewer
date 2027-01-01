import { useState } from 'react'
import { Check, CornerDownRight, Loader2 } from 'lucide-react'
import { useReviewStore, type CodeIssue } from '../store/reviewStore'
import { applyFix } from '../api/reviewApi'
import { getErrorMessage } from '../lib/errors'

const SEVERITIES = ['High', 'Medium', 'Low'] as const
type Filter = 'All' | (typeof SEVERITIES)[number]

const BADGE: Record<string, string> = { High: 'badge-high', Medium: 'badge-medium', Low: 'badge-low' }

interface Props {
  onIssueClick: (line: number) => void
  onFixReady: () => void
}

export default function IssuesList({ onIssueClick, onFixReady }: Props) {
  const { review, code, isFixing, proposeFix, setFixing, highlightLine } = useReviewStore()
  const [filter, setFilter] = useState<Filter>('All')
  const [fixing, setFixingIssue] = useState<CodeIssue | null>(null)
  const [failed, setFailed] = useState<{ issue: CodeIssue; message: string } | null>(null)

  if (!review) return null

  const count = (f: Filter) => (f === 'All' ? review.issues.length : review.issues.filter((i) => i.severity === f).length)
  const shown = review.issues
    .filter((i) => filter === 'All' || i.severity === filter)
    .sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))

  const fix = async (issue: CodeIssue) => {
    setFixing(true)
    setFixingIssue(issue)
    setFailed(null)
    try {
      proposeFix(await applyFix(code, issue), issue)
      onFixReady()
    } catch (err) {
      setFailed({ issue, message: getErrorMessage(err) })
    } finally {
      setFixing(false)
      setFixingIssue(null)
    }
  }

  if (!review.issues.length) {
    return (
      <div className="panel p-5 text-center">
        <Check size={28} className="mx-auto text-emerald-400" aria-hidden="true" />
        <p className="mt-2 font-semibold text-white">No issues found</p>
        <p className="mt-1 text-sm text-neutral-400">Nothing in this code needs your attention.</p>
      </div>
    )
  }

  return (
    <section aria-labelledby="issues-title">
      <h2 id="issues-title" className="text-lg font-bold text-white">Issues</h2>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Filter by severity">
        {(['All', ...SEVERITIES] as const).filter((f) => f === 'All' || count(f) > 0).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`rounded-lg border px-3 py-1 text-sm font-medium ${
              filter === f ? 'border-primary-400 bg-primary-900 text-primary-200' : 'border-neutral-700 text-neutral-300 hover:bg-neutral-800'
            }`}
          >
            {f} {count(f)}
          </button>
        ))}
      </div>

      <ul className="mt-3 space-y-3">
        {shown.map((issue, index) => (
          <li
            key={`${issue.line}-${issue.category}-${index}`}
            className={`panel p-4 ${highlightLine === issue.line ? 'border-primary-400' : ''} ${issue.fixed ? 'opacity-70' : ''}`}
          >
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className={BADGE[issue.severity] ?? 'badge-low'}>{issue.severity}</span>
              <span className="text-neutral-300">{issue.category}</span>
              <button
                onClick={() => onIssueClick(issue.line)}
                aria-label={`Show line ${issue.line} in the editor`}
                className="ml-auto inline-flex items-center justify-center gap-1 rounded px-1.5 font-medium text-primary-300 hover:bg-neutral-800"
              >
                <CornerDownRight size={14} aria-hidden="true" /> Line {issue.line}
              </button>
            </div>
            <h3 className="mt-2 font-semibold text-white">{issue.problem}</h3>
            <p className="mt-1 text-neutral-300 md:text-sm">{issue.suggestion}</p>
            {issue.fixed ? (
              <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-emerald-400"><Check size={16} aria-hidden="true" /> Fixed</p>
            ) : (
              <button onClick={() => fix(issue)} disabled={isFixing} className="btn-secondary mt-3 px-3.5 py-1.5">
                {fixing === issue && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                {fixing === issue ? 'Writing a fix' : failed?.issue === issue ? 'Try the fix again' : 'Suggest a fix'}
              </button>
            )}
            {failed?.issue === issue && <p role="alert" className="mt-2 text-sm text-red-300">{failed.message}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
