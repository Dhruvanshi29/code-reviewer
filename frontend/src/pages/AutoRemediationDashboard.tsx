import { getAutoRemediation, getBugPrediction, type AutoRemediationData } from '../api/reviewApi'
import { useNavigate } from 'react-router-dom'
import { Empty, Facts, Page, Result, Severity, Snippet } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'
import { useReviewStore, type FileEntry } from '../store/reviewStore'

/** The fixes come back without a severity, so keep the one each issue had. */
async function load(files: FileEntry[]): Promise<AutoRemediationData & { severity: Record<string, string> }> {
  const { predictions }: { predictions: Array<{ file_name: string; bug_risk: string; reason: string }> } = await getBugPrediction(files)
  const issues = predictions
    // The risk arrives as text, such as "65%".
    .map((p) => ({ ...p, risk: parseFloat(p.bug_risk) || 0 }))
    .filter((p) => p.risk >= 40)
    .sort((a, b) => b.risk - a.risk)
    .slice(0, 5)
    .map((p, i) => ({
      issue_id: `ISSUE-${String(i + 1).padStart(3, '0')}`,
      file: p.file_name,
      issue_type: 'Risky file',
      severity: p.risk >= 75 ? 'High' : 'Medium',
      description: p.reason,
    }))
  if (!issues.length) return { fixes: [], severity: {}, summary: { total_fixes: 0, critical_fixes: 0, high_fixes: 0, medium_fixes: 0, total_effort: '', estimated_risk_reduction: '', auto_fixable: false } }
  const result = await getAutoRemediation(files, issues)
  return { ...result, severity: Object.fromEntries(issues.flatMap((i) => [[i.issue_id, i.severity], [i.file, i.severity]])) }
}

/** First line of the quoted code, found in the loaded file. */
function findLine(files: FileEntry[], name: string, code: string): number | undefined {
  const wanted = code.split('\n').map((l) => l.trim()).find((l) => l.length > 3)
  const index = files.find((f) => f.name === name)?.content.split('\n').findIndex((l) => wanted && l.trim() === wanted) ?? -1
  return index < 0 ? undefined : index + 1
}

export default function AutoRemediationDashboard() {
  const navigate = useNavigate()
  const files = useReviewStore((s) => s.files)
  const openFile = useReviewStore((s) => s.openFile)
  const request = useAnalysis(load)

  return (
    <Page title="Auto-Remediation" intro="Suggested changes for your riskiest files. Nothing changes until you edit the file yourself.">
      <Result request={request} label="Writing fixes for the riskiest files">
        {({ fixes, summary, severity }) => fixes.length === 0 ? <Empty>No fixes to suggest. Nothing in these files looked risky enough.</Empty> : (
          <>
            <Facts items={[['Suggested fixes', summary.total_fixes], ['Total effort', summary.total_effort], ['Risk removed', summary.estimated_risk_reduction]]} />
            <ul className="space-y-3">
              {fixes.map((fix, i) => {
                const level = severity[fix.issue_id] ?? severity[fix.file]
                return (
                  <li key={i} className="panel space-y-4 p-4 md:p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      {level && <Severity level={level} />}
                      <h2 className="w-full break-all font-mono text-base sm:w-auto font-semibold text-white">{fix.file}</h2>
                      {files.some((f) => f.name === fix.file) && (
                        <button onClick={() => { openFile(fix.file, findLine(files, fix.file, fix.current_code)); navigate('/app') }} className="btn-secondary ml-auto px-3.5 py-1.5">Open in editor</button>
                      )}
                    </div>
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div className="min-w-0"><h3 className="mb-1.5 text-sm text-neutral-400">Now</h3><Snippet>{fix.current_code || 'Not shown'}</Snippet></div>
                      <div className="min-w-0"><h3 className="mb-1.5 text-sm text-neutral-400">Suggested</h3><Snippet>{fix.suggested_fix}</Snippet></div>
                    </div>
                    <Facts items={[['Kind of change', fix.fix_type.replace(/_/g, ' ')], ['Effort', fix.estimated_effort], ['Risk removed', fix.risk_reduction], ['AI confidence', `${fix.confidence}%`]]} />
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </Result>
    </Page>
  )
}
