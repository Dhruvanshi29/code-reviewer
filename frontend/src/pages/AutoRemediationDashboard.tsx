import { useEffect, useState } from 'react'
import { Wrench, CheckCircle, Activity, FileText, ArrowRight, Clock } from 'lucide-react'
import { getAutoRemediation, type AutoRemediationData, type FixSuggestion } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

export default function AutoRemediationDashboard() {
  const [loading, setLoading] = useState(true)
  const [remediationData, setRemediationData] = useState<AutoRemediationData | null>(null)
  const [selectedFix, setSelectedFix] = useState<FixSuggestion | null>(null)

  const { files } = useReviewStore()

  useEffect(() => {
    // Simulate getting issues from bug intelligence
    const mockIssues = [
      {
        issue_id: "ISSUE-001",
        file: "payment_service.py",
        issue_type: "SQL Injection",
        severity: "Critical",
        description: "Dynamic SQL query construction detected"
      },
      {
        issue_id: "ISSUE-002",
        file: "auth_controller.py",
        issue_type: "Missing Rate Limiting",
        severity: "High",
        description: "No rate limiting on authentication endpoints"
      },
      {
        issue_id: "ISSUE-003",
        file: "database.py",
        issue_type: "Missing Indexes",
        severity: "Medium",
        description: "Frequently queried columns lack indexes"
      }
    ]

    getAutoRemediation(files, mockIssues)
      .then(data => setRemediationData(data))
      .catch(err => console.error(err))
      .finally(() => setLoading(false))
  }, [files])

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Activity className="w-12 h-12 text-emerald-500 animate-pulse" />
      </div>
    )
  }

  if (!remediationData) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <div className="text-center">
          <Wrench className="w-16 h-16 text-neutral-600 mx-auto mb-4" />
          <p className="text-neutral-400">No remediation suggestions available.</p>
        </div>
      </div>
    )
  }

  const { fixes, summary } = remediationData

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'Critical': return 'text-rose-500 border-rose-500/30 bg-rose-500/10'
      case 'High': return 'text-orange-500 border-orange-500/30 bg-orange-500/10'
      case 'Medium': return 'text-yellow-500 border-yellow-500/30 bg-yellow-500/10'
      default: return 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10'
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6 md:space-y-8">
        <header className="flex items-center gap-3 md:gap-4 border-b border-neutral-800 pb-4 md:pb-6">
          <div className="p-2 md:p-3 bg-emerald-500/10 rounded-lg md:rounded-xl">
            <Wrench className="w-6 h-6 md:w-8 md:h-8 text-emerald-500" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Auto Remediation</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Automated fix suggestions for identified issues.</p>
          </div>
        </header>

        {/* Summary */}
        <div className="bg-gradient-to-br from-emerald-900/20 to-neutral-900 border border-emerald-500/20 rounded-2xl md:rounded-3xl p-4 md:p-8">
          <div className="flex items-center justify-between flex-col md:flex-row">
            <div className="w-full md:w-auto">
              <h2 className="text-neutral-400 uppercase tracking-widest font-semibold text-xs md:text-sm mb-2">Remediation Summary</h2>
              <div className="text-3xl md:text-4xl font-bold text-white mb-2">{summary.total_fixes} Fixes Available</div>
              <p className="text-neutral-400 text-sm md:text-base">
                {summary.auto_fixable ? 'Most issues can be automatically fixed' : 'Some issues require manual intervention'}
              </p>
              <div className="flex items-center gap-3 md:gap-4 mt-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 md:w-5 md:h-5 text-emerald-500" />
                  <span className="text-xs md:text-sm text-neutral-300">Total Effort: {summary.total_effort}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 md:w-5 md:h-5 text-emerald-500" />
                  <span className="text-xs md:text-sm text-neutral-300">Risk Reduction: {summary.estimated_risk_reduction}</span>
                </div>
              </div>
            </div>
            <div className="hidden md:flex gap-6 mt-4 md:mt-0">
              <div className="text-center">
                <div className="text-2xl md:text-3xl font-bold text-rose-500">{summary.critical_fixes}</div>
                <div className="text-xs text-neutral-500 uppercase mt-1">Critical</div>
              </div>
              <div className="text-center">
                <div className="text-2xl md:text-3xl font-bold text-orange-500">{summary.high_fixes}</div>
                <div className="text-xs text-neutral-500 uppercase mt-1">High</div>
              </div>
              <div className="text-center">
                <div className="text-2xl md:text-3xl font-bold text-yellow-500">{summary.medium_fixes}</div>
                <div className="text-xs text-neutral-500 uppercase mt-1">Medium</div>
              </div>
            </div>
          </div>
        </div>

        {/* Fix Suggestions */}
        <div className="grid grid-cols-1 gap-4 md:gap-6">
          {fixes.map((fix, idx: number) => (
            <div 
              key={idx} 
              className={`bg-neutral-900/50 border ${getSeverityColor(fix.issue_type)} rounded-xl md:rounded-2xl p-4 md:p-6 cursor-pointer hover:bg-neutral-900 transition-colors`}
              onClick={() => setSelectedFix(fix)}
            >
              <div className="flex items-start justify-between mb-3 md:mb-4">
                <div className="flex items-center gap-2 md:gap-3">
                  <div className={`w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center ${
                    fix.issue_type === 'Critical' ? 'bg-rose-500/10 text-rose-500' :
                    fix.issue_type === 'High' ? 'bg-orange-500/10 text-orange-500' :
                    'bg-yellow-500/10 text-yellow-500'
                  }`}>
                    <Wrench className="w-4 h-4 md:w-5 md:h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base md:text-lg">{fix.issue_type}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <FileText className="w-3 h-3 md:w-4 md:h-4 text-neutral-500" />
                      <span className="text-xs md:text-sm text-neutral-300 font-mono">{fix.file}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xl md:text-2xl font-bold">{fix.confidence}%</div>
                  <div className="text-xs text-neutral-500 uppercase mt-1">Confidence</div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mb-3 md:mb-4">
                <div className="bg-neutral-950/50 p-2 md:p-3 rounded-lg">
                  <div className="text-xs text-neutral-500 uppercase mb-1">Effort</div>
                  <div className="font-semibold text-white">{fix.estimated_effort}</div>
                </div>
                <div className="bg-neutral-950/50 p-2 md:p-3 rounded-lg">
                  <div className="text-xs text-neutral-500 uppercase mb-1">Risk Reduction</div>
                  <div className="font-semibold text-emerald-500">{fix.risk_reduction}</div>
                </div>
                <div className="bg-neutral-950/50 p-2 md:p-3 rounded-lg">
                  <div className="text-xs text-neutral-500 uppercase mb-1">Fix Type</div>
                  <div className="font-semibold text-blue-500 capitalize">{fix.fix_type.replace('_', ' ')}</div>
                </div>
              </div>

              <div className="bg-neutral-950 border border-neutral-800 rounded-lg md:rounded-xl p-3 md:p-4">
                <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Current Code</h4>
                <code className="text-xs text-neutral-400 font-mono block mb-2 bg-neutral-950 p-2 rounded">
                  {fix.current_code}
                </code>
                <div className="flex items-center justify-center my-2">
                  <ArrowRight className="w-3 h-3 md:w-4 md:h-4 text-neutral-500" />
                </div>
                <h4 className="text-xs md:text-sm font-semibold text-emerald-500 uppercase mb-2">Suggested Fix</h4>
                <code className="text-xs text-emerald-400 font-mono block bg-emerald-900/20 p-2 rounded">
                  {fix.suggested_fix}
                </code>
              </div>
            </div>
          ))}
        </div>

        {/* Selected Fix Details */}
        {selectedFix && (
          <div className="bg-neutral-900/50 border border-emerald-500/30 rounded-xl md:rounded-2xl p-4 md:p-6 animate-in fade-in slide-in-from-bottom-4">
            <div className="flex items-center justify-between mb-3 md:mb-4">
              <h3 className="text-lg md:text-xl font-bold text-white">Fix Details</h3>
              <button 
                onClick={() => setSelectedFix(null)}
                className="text-neutral-500 hover:text-white"
              >
                Close
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
              <div>
                <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Issue Analysis</h4>
                <p className="text-xs md:text-sm text-neutral-300 mb-4">
                  The issue in {selectedFix.file} involves {selectedFix.issue_type.toLowerCase()} which could lead to security vulnerabilities or performance issues.
                </p>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs md:text-sm text-neutral-400">
                    <CheckCircle className="w-3 h-3 md:w-4 md:h-4 text-emerald-500" />
                    <span>Fix Type: {selectedFix.fix_type.replace('_', ' ')}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs md:text-sm text-neutral-400">
                    <CheckCircle className="w-3 h-3 md:w-4 md:h-4 text-emerald-500" />
                    <span>Confidence: {selectedFix.confidence}%</span>
                  </div>
                </div>
              </div>
              <div>
                <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Implementation Steps</h4>
                <ol className="space-y-2 text-xs md:text-sm text-neutral-300">
                  <li className="flex items-start gap-2">
                    <span className="bg-emerald-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">1</span>
                    Review the suggested fix code
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="bg-emerald-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">2</span>
                    Test the change in a development environment
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="bg-emerald-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">3</span>
                    Run existing test suite to ensure no regressions
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="bg-emerald-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0 mt-0.5">4</span>
                    Deploy to production after approval
                  </li>
                </ol>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
