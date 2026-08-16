import { useEffect, useState } from 'react'
import { AlertTriangle, ShieldAlert, Activity, Bug, BarChart3, ArrowRight, FileText, CheckCircle } from 'lucide-react'
import {
  getBugIntelligence,
  scanRepository,
  analyzeFailurePropagation,
  analyzeCrossFileBugs,
  type BugIntelligenceData,
  type RepositoryScanData,
  type FailurePropagationData,
  type CrossFileBugsData,
} from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

export default function BugIntelligenceDashboard() {
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'risks' | 'propagation' | 'cross-file'>('overview')
  const [intelligence, setIntelligence] = useState<BugIntelligenceData | null>(null)
  const [scanData, setScanData] = useState<RepositoryScanData | null>(null)
  const [propagationData, setPropagationData] = useState<FailurePropagationData | null>(null)
  const [crossFileData, setCrossFileData] = useState<CrossFileBugsData | null>(null)

  const { files } = useReviewStore()

  useEffect(() => {
    const analyze = async () => {
      setLoading(true)
      try {
        const [intel, scan, prop, crossFile] = await Promise.all([
          getBugIntelligence(files),
          scanRepository(files),
          analyzeFailurePropagation(files, {}),
          analyzeCrossFileBugs(files, {})
        ])
        setIntelligence(intel)
        setScanData(scan)
        setPropagationData(prop)
        setCrossFileData(crossFile)
      } catch (err) {
        console.error('Analysis failed:', err)
      } finally {
        setLoading(false)
      }
    }
    analyze()
  }, [files])

  const getRiskColor = (level: string) => {
    switch (level.toLowerCase()) {
      case 'critical': return 'text-rose-500 border-rose-500/30 bg-rose-500/10'
      case 'high': return 'text-orange-500 border-orange-500/30 bg-orange-500/10'
      case 'medium': return 'text-yellow-500 border-yellow-500/30 bg-yellow-500/10'
      default: return 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10'
    }
  }

  const getRiskBadge = (level: string) => {
    switch (level.toLowerCase()) {
      case 'critical': return <span className="px-2 py-1 bg-rose-600 text-white text-xs rounded-full font-semibold">Critical</span>
      case 'high': return <span className="px-2 py-1 bg-orange-600 text-white text-xs rounded-full font-semibold">High</span>
      case 'medium': return <span className="px-2 py-1 bg-yellow-600 text-white text-xs rounded-full font-semibold">Medium</span>
      default: return <span className="px-2 py-1 bg-emerald-600 text-white text-xs rounded-full font-semibold">Low</span>
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Activity className="w-12 h-12 text-emerald-500 animate-pulse" />
      </div>
    )
  }

  if (!intelligence) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-16 h-16 text-neutral-600 mx-auto mb-4" />
          <p className="text-neutral-400">No intelligence data available. Import files to analyze.</p>
        </div>
      </div>
    )
  }

  const { repository_analysis, file_risks, health_scores, recommendations } = intelligence

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6 md:space-y-8">
        {/* Header */}
        <header className="flex items-center gap-3 md:gap-4 border-b border-neutral-800 pb-4 md:pb-6">
          <div className="p-2 md:p-3 bg-rose-500/10 rounded-lg md:rounded-xl">
            <Bug className="w-6 h-6 md:w-8 md:h-8 text-rose-500" />
          </div>
          <div>
            <h1 className="text-xl md:text-3xl font-bold text-white tracking-tight">Bug Intelligence Engine</h1>
            <p className="text-xs md:text-sm text-neutral-400 mt-1">Comprehensive bug analysis and risk assessment for your entire repository.</p>
          </div>
        </header>

        {/* Overview Tabs */}
        <div className="flex gap-2 border-b border-neutral-800 overflow-x-auto">
          {(['overview', 'risks', 'propagation', 'cross-file'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 md:px-6 py-2 md:py-3 text-xs md:text-sm font-semibold whitespace-nowrap transition-colors ${
                activeTab === tab
                  ? 'text-emerald-400 border-b-2 border-emerald-500'
                  : 'text-neutral-500 hover:text-neutral-300'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1).replace('-', ' ')}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-8 animate-in fade-in duration-500">
            {/* Overall Risk Score */}
            <div className="bg-gradient-to-br from-rose-900/20 to-neutral-900 border border-rose-500/20 rounded-2xl md:rounded-3xl p-4 md:p-8">
              <div className="flex items-center justify-between flex-col md:flex-row">
                <div className="w-full md:w-auto">
                  <h2 className="text-neutral-400 uppercase tracking-widest font-semibold text-xs md:text-sm mb-2">Overall Repository Risk</h2>
                  <div className="text-5xl md:text-7xl font-black text-white">{repository_analysis.overall_risk_score}</div>
                  <p className={`text-xl md:text-2xl font-bold mt-2 ${repository_analysis.risk_level === 'Critical' ? 'text-rose-500' : repository_analysis.risk_level === 'High' ? 'text-orange-500' : 'text-emerald-500'}`}>
                    {repository_analysis.risk_level} Risk
                  </p>
                  <p className="text-neutral-400 mt-4 text-sm md:text-base">
                    Analyzed {repository_analysis.files_analyzed} files with {repository_analysis.issues_found} total issues found ({repository_analysis.critical_issues} critical)
                  </p>
                </div>
                <div className="hidden md:flex gap-8 mt-4 md:mt-0">
                  <div className="text-center">
                    <div className="text-3xl md:text-4xl font-bold text-white">{repository_analysis.high_risk_files.length}</div>
                    <div className="text-xs text-neutral-500 uppercase mt-1">High Risk Files</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl md:text-4xl font-bold text-white">{repository_analysis.medium_risk_files.length}</div>
                    <div className="text-xs text-neutral-500 uppercase mt-1">Medium Risk Files</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl md:text-4xl font-bold text-white">{repository_analysis.low_risk_files.length}</div>
                    <div className="text-xs text-neutral-500 uppercase mt-1">Low Risk Files</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Health Scores */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
              <div className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl">
                <div className="flex items-center gap-2 md:gap-3 mb-3 md:mb-4">
                  <ShieldAlert className="w-5 h-5 md:w-6 md:h-6 text-rose-500" />
                  <h3 className="text-xs md:text-neutral-400 font-semibold">Security</h3>
                </div>
                <div className="text-3xl md:text-4xl font-bold text-white mb-2">{health_scores.security_score.toFixed(1)}/10</div>
                <div className="w-full bg-neutral-800 h-1.5 md:h-2 rounded-full overflow-hidden">
                  <div className="bg-rose-500 h-full" style={{ width: `${(health_scores.security_score / 10) * 100}%` }} />
                </div>
              </div>
              <div className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl">
                <div className="flex items-center gap-2 md:gap-3 mb-3 md:mb-4">
                  <Activity className="w-5 h-5 md:w-6 md:h-6 text-emerald-500" />
                  <h3 className="text-xs md:text-neutral-400 font-semibold">Maintainability</h3>
                </div>
                <div className="text-3xl md:text-4xl font-bold text-white mb-2">{health_scores.maintainability_score.toFixed(1)}/10</div>
                <div className="w-full bg-neutral-800 h-1.5 md:h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full" style={{ width: `${(health_scores.maintainability_score / 10) * 100}%` }} />
                </div>
              </div>
              <div className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl">
                <div className="flex items-center gap-2 md:gap-3 mb-3 md:mb-4">
                  <BarChart3 className="w-5 h-5 md:w-6 md:h-6 text-blue-500" />
                  <h3 className="text-xs md:text-neutral-400 font-semibold">Complexity</h3>
                </div>
                <div className="text-3xl md:text-4xl font-bold text-white mb-2">{health_scores.complexity_score.toFixed(1)}/10</div>
                <div className="w-full bg-neutral-800 h-1.5 md:h-2 rounded-full overflow-hidden">
                  <div className="bg-blue-500 h-full" style={{ width: `${(health_scores.complexity_score / 10) * 100}%` }} />
                </div>
              </div>
              <div className="bg-neutral-900/50 border border-neutral-800 p-4 md:p-6 rounded-xl md:rounded-2xl">
                <div className="flex items-center gap-2 md:gap-3 mb-3 md:mb-4">
                  <CheckCircle className="w-5 h-5 md:w-6 md:h-6 text-purple-500" />
                  <h3 className="text-xs md:text-neutral-400 font-semibold">Testing</h3>
                </div>
                <div className="text-3xl md:text-4xl font-bold text-white mb-2">{health_scores.testing_score.toFixed(1)}/10</div>
                <div className="w-full bg-neutral-800 h-1.5 md:h-2 rounded-full overflow-hidden">
                  <div className="bg-purple-500 h-full" style={{ width: `${(health_scores.testing_score / 10) * 100}%` }} />
                </div>
              </div>
            </div>

            {/* Module Architecture Summary from Scan */}
            {scanData?.module_analysis && (
              <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl md:rounded-2xl p-4 md:p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2 md:gap-3">
                    <BarChart3 className="w-5 h-5 text-indigo-400" />
                    <h3 className="text-base md:text-lg font-semibold text-white">Repository Module Architecture</h3>
                  </div>
                  <span className="text-xs bg-indigo-500/20 text-indigo-300 font-semibold px-2.5 py-1 rounded-full">
                    {scanData.module_analysis.total_modules} Total Modules
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-4">
                  <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-800/80">
                    <div className="text-xs text-neutral-400 uppercase font-medium">Avg Coverage</div>
                    <div className="text-2xl font-bold text-white mt-1">{scanData.module_analysis.average_test_coverage}%</div>
                  </div>
                  <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-800/80">
                    <div className="text-xs text-neutral-400 uppercase font-medium">Tested Modules</div>
                    <div className="text-2xl font-bold text-emerald-400 mt-1">{scanData.module_analysis.modules_with_tests}</div>
                  </div>
                  <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-800/80">
                    <div className="text-xs text-neutral-400 uppercase font-medium">Untested Modules</div>
                    <div className="text-2xl font-bold text-rose-400 mt-1">{scanData.module_analysis.modules_without_tests}</div>
                  </div>
                  <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-800/80">
                    <div className="text-xs text-neutral-400 uppercase font-medium">Complex Modules</div>
                    <div className="text-2xl font-bold text-orange-400 mt-1">{scanData.module_analysis.most_complex_modules?.length || 0}</div>
                  </div>
                </div>
              </div>
            )}

            {/* Critical Files */}
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl md:rounded-2xl p-4 md:p-6">
              <h3 className="text-base md:text-lg font-semibold text-white mb-3 md:mb-4">Critical Files Requiring Attention</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
                {repository_analysis.high_risk_files.map((file: string, idx: number) => (
                  <div key={idx} className="bg-neutral-950 border border-rose-500/20 p-3 md:p-4 rounded-lg md:rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2 md:gap-3">
                      <FileText className="w-4 h-4 md:w-5 md:h-5 text-rose-500" />
                      <span className="font-mono text-xs md:text-sm text-neutral-300">{file}</span>
                    </div>
                    {getRiskBadge('Critical')}
                  </div>
                ))}
              </div>
            </div>

            {/* Recommendations */}
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl md:rounded-2xl p-4 md:p-6">
              <h3 className="text-base md:text-lg font-semibold text-white mb-3 md:mb-4">Top Recommendations</h3>
              <div className="space-y-3 md:space-y-4">
                {recommendations.slice(0, 3).map((rec, idx: number) => (
                  <div key={idx} className="bg-neutral-950 border border-neutral-800 p-3 md:p-4 rounded-lg md:rounded-xl flex items-start gap-3 md:gap-4">
                    <div className={`w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      rec.priority === 'Critical' ? 'bg-rose-500/10 text-rose-500' :
                      rec.priority === 'High' ? 'bg-orange-500/10 text-orange-500' :
                      'bg-blue-500/10 text-blue-500'
                    }`}>
                      {rec.priority === 'Critical' ? <AlertTriangle className="w-4 h-4 md:w-5 md:h-5" /> : <CheckCircle className="w-4 h-4 md:w-5 md:h-5" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          rec.priority === 'Critical' ? 'bg-rose-500/20 text-rose-400' :
                          rec.priority === 'High' ? 'bg-orange-500/20 text-orange-400' :
                          'bg-blue-500/20 text-blue-400'
                        }`}>
                          {rec.priority}
                        </span>
                        <span className="text-xs md:text-sm text-neutral-400">{rec.estimated_effort}</span>
                      </div>
                      <h4 className="font-semibold text-white mb-1 text-sm md:text-base">{rec.title}</h4>
                      <p className="text-xs md:text-sm text-neutral-400 mb-2">{rec.description}</p>
                      <p className="text-xs md:text-sm text-emerald-400">{rec.business_impact}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Risks Tab */}
        {activeTab === 'risks' && (
          <div className="space-y-4 md:space-y-6 animate-in fade-in duration-500">
            <h2 className="text-xl md:text-2xl font-bold text-white">File Risk Analysis</h2>
            <div className="grid grid-cols-1 gap-3 md:gap-4">
              {file_risks.map((risk, idx: number) => (
                <div key={idx} className={`bg-neutral-900/50 border ${getRiskColor(risk.risk_level)} rounded-xl md:rounded-2xl p-4 md:p-6`}>
                  <div className="flex items-start justify-between mb-3 md:mb-4">
                    <div className="flex items-center gap-2 md:gap-3">
                      <FileText className="w-5 h-5 md:w-6 md:h-6" />
                      <div>
                        <h3 className="font-bold text-base md:text-lg">{risk.file}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xl md:text-2xl font-bold">{risk.risk_score}</span>
                          <span className="text-xs md:text-sm opacity-70">/ 100 Risk Score</span>
                        </div>
                      </div>
                    </div>
                    {getRiskBadge(risk.risk_level)}
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-3 md:mb-4">
                    <div className="bg-neutral-950/50 p-2 md:p-3 rounded-lg">
                      <div className="text-xs text-neutral-500 uppercase">Confidence</div>
                      <div className="font-bold text-white">{risk.confidence ?? 90}%</div>
                    </div>
                    <div className="bg-neutral-950/50 p-2 md:p-3 rounded-lg">
                      <div className="text-xs text-neutral-500 uppercase">Complexity</div>
                      <div className="font-bold text-white">{risk.metrics?.cyclomatic_complexity ?? 'N/A'}</div>
                    </div>
                    <div className="bg-neutral-950/50 p-2 md:p-3 rounded-lg">
                      <div className="text-xs text-neutral-500 uppercase">Test Coverage</div>
                      <div className="font-bold text-white">{risk.metrics?.test_coverage ?? 0}%</div>
                    </div>
                    <div className="bg-neutral-950/50 p-2 md:p-3 rounded-lg">
                      <div className="text-xs text-neutral-500 uppercase">Dependencies</div>
                      <div className="font-bold text-white">{risk.metrics?.dependencies_count ?? 0}</div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-2 text-sm md:text-base">Risk Reasons:</h4>
                    <ul className="space-y-1">
                      {risk.reasons.map((reason: string, rIdx: number) => (
                        <li key={rIdx} className="flex items-start gap-2 text-xs md:text-sm text-neutral-300">
                          <ArrowRight className="w-3 h-3 md:w-4 md:h-4 mt-0.5 flex-shrink-0" />
                          {reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Propagation Tab */}
        {activeTab === 'propagation' && propagationData && (
          <div className="space-y-4 md:space-y-6 animate-in fade-in duration-500">
            <h2 className="text-xl md:text-2xl font-bold text-white">Failure Propagation Analysis</h2>
            <div className="space-y-3 md:space-y-4">
              {propagationData.failure_chains.map((chain, idx: number) => (
                <div key={idx} className="bg-neutral-900/50 border border-neutral-800 rounded-xl md:rounded-2xl p-4 md:p-6">
                  <div className="flex items-start gap-3 md:gap-4 mb-3 md:mb-4">
                    <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-rose-500/10 flex items-center justify-center flex-shrink-0">
                      <AlertTriangle className="w-5 h-5 md:w-6 md:h-6 text-rose-500" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base md:text-lg">{chain.failure_point}</h3>
                      <p className="text-xs md:text-sm text-neutral-400">{chain.failure_type}</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 mb-3 md:mb-4">
                    <div>
                      <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Direct Impact</h4>
                      <div className="flex flex-wrap gap-2">
                        {chain.direct_impact.map((f: string, fIdx: number) => (
                          <span key={fIdx} className="px-2 py-1 bg-neutral-950 border border-neutral-800 rounded text-xs text-neutral-300 font-mono">{f}</span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Secondary Impact</h4>
                      <div className="flex flex-wrap gap-2">
                        {chain.secondary_impact.map((f: string, fIdx: number) => (
                          <span key={fIdx} className="px-2 py-1 bg-neutral-950 border border-neutral-800 rounded text-xs text-neutral-300 font-mono">{f}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="bg-neutral-950/50 p-3 md:p-4 rounded-xl mb-3 md:mb-4">
                    <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Business Impact</h4>
                    <p className="text-xs md:text-sm text-neutral-300">{chain.business_impact}</p>
                  </div>

                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-4">
                      <div>
                        <div className="text-xs text-neutral-500 uppercase">Recovery Time</div>
                        <div className="font-semibold text-white">{chain.recovery_time_estimate}</div>
                      </div>
                      <div>
                        <div className="text-xs text-neutral-500 uppercase">Cascading Risk</div>
                        <div className={`font-semibold ${
                          chain.cascading_risk === 'Critical' ? 'text-rose-500' :
                          chain.cascading_risk === 'High' ? 'text-orange-500' :
                          'text-yellow-500'
                        }`}>
                          {chain.cascading_risk || 'Moderate'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cross-File Tab */}
        {activeTab === 'cross-file' && crossFileData && (
          <div className="space-y-4 md:space-y-6 animate-in fade-in duration-500">
            <h2 className="text-xl md:text-2xl font-bold text-white">Cross-File Issues</h2>
            <div className="grid grid-cols-1 gap-3 md:gap-4">
              {crossFileData.findings.map((finding, idx: number) => (
                <div key={idx} className={`bg-neutral-900/50 border ${
                  finding.severity === 'Critical' ? 'border-rose-500/30' :
                  finding.severity === 'High' ? 'border-orange-500/30' :
                  'border-neutral-800'
                } rounded-xl md:rounded-2xl p-4 md:p-6`}>
                  <div className="flex items-start justify-between mb-3 md:mb-4">
                    <div className="flex items-center gap-2 md:gap-3">
                      <div className={`w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center ${
                        finding.severity === 'Critical' ? 'bg-rose-500/10 text-rose-500' :
                        finding.severity === 'High' ? 'bg-orange-500/10 text-orange-500' :
                        'bg-yellow-500/10 text-yellow-500'
                      }`}>
                        <Bug className="w-4 h-4 md:w-5 md:h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-base md:text-lg">{finding.issue_type}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          {getRiskBadge(finding.severity)}
                          <span className="text-xs text-neutral-500">ID: {finding.issue_id}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mb-3 md:mb-4">
                    <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Problem</h4>
                    <p className="text-xs md:text-sm text-neutral-300">{finding.problem}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 mb-3 md:mb-4">
                    <div>
                      <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Affected Files</h4>
                      <div className="flex flex-wrap gap-2">
                        {finding.files_involved.map((f: string, fIdx: number) => (
                          <span key={fIdx} className="px-2 py-1 bg-neutral-950 border border-neutral-800 rounded text-xs text-neutral-300 font-mono">{f}</span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Affected Functions</h4>
                      <div className="flex flex-wrap gap-2">
                        {(finding.affected_functions || []).map((f: string, fIdx: number) => (
                          <span key={fIdx} className="px-2 py-1 bg-neutral-950 border border-neutral-800 rounded text-xs text-neutral-300 font-mono">{f}()</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="bg-neutral-950/50 p-3 md:p-4 rounded-xl">
                    <h4 className="text-xs md:text-sm font-semibold text-neutral-500 uppercase mb-2">Recommended Fix</h4>
                    <p className="text-xs md:text-sm text-neutral-300 mb-2">{finding.recommended_fix}</p>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-500">Effort: {finding.estimated_fix_effort}</span>
                      <span className="text-neutral-500">Duplication Score: {((finding.code_duplication_score ?? 0) * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
