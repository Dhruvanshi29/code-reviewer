import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import CommandPalette from './components/CommandPalette'
import { ToastProvider } from './lib/toast'

// Keep the landing page eager; load the editor only when /app is opened.
import LandingPage from './pages/LandingPage'

// All secondary dashboards are code-split via React.lazy
const AnalysisShell = lazy(() => import('./components/AnalysisShell'))
const AppPage = lazy(() => import('./pages/AppPage'))
const ArchitectureDashboard = lazy(() => import('./pages/ArchitectureDashboard'))
const ExecutiveDashboard = lazy(() => import('./pages/ExecutiveDashboard'))
const RepositoryIntelligenceDashboard = lazy(() => import('./pages/RepositoryIntelligenceDashboard'))
const ChangeImpactAnalysis = lazy(() => import('./pages/ChangeImpactAnalysis'))
const DependencyExplorer = lazy(() => import('./pages/DependencyExplorer'))
const DeadCodeExplorer = lazy(() => import('./pages/DeadCodeExplorer'))
const RootCauseExplorer = lazy(() => import('./pages/RootCauseExplorer'))
const RepositorySimulation = lazy(() => import('./pages/RepositorySimulation'))
const RepositoryHealthDashboard = lazy(() => import('./pages/RepositoryHealthDashboard'))
const BugIntelligenceDashboard = lazy(() => import('./pages/BugIntelligenceDashboard'))
const TrendAnalysisDashboard = lazy(() => import('./pages/TrendAnalysisDashboard'))
const TeamAggregationDashboard = lazy(() => import('./pages/TeamAggregationDashboard'))
const AutoRemediationDashboard = lazy(() => import('./pages/AutoRemediationDashboard'))
const ExecutiveEngineeringCenter = lazy(() => import('./pages/ExecutiveEngineeringCenter'))
const EngineeringTimeline = lazy(() => import('./pages/EngineeringTimeline'))
const RiskHeatmap = lazy(() => import('./pages/RiskHeatmap'))
const OnboardingDashboard = lazy(() => import('./pages/OnboardingDashboard'))
const MigrationPlanner = lazy(() => import('./pages/MigrationPlanner'))
const SecurityCommandCenter = lazy(() => import('./pages/SecurityCommandCenter'))
const PolicyStudio = lazy(() => import('./pages/PolicyStudio'))
const ComplianceOverview = lazy(() => import('./pages/ComplianceOverview'))
const WorkflowMonitor = lazy(() => import('./pages/WorkflowMonitor'))
const PRReviewSwarm = lazy(() => import('./pages/PRReviewSwarm'))
const AutoFixApproval = lazy(() => import('./pages/AutoFixApproval'))
const ReleaseCaptain = lazy(() => import('./pages/ReleaseCaptain'))
const KnowledgeGraphExplorer = lazy(() => import('./pages/KnowledgeGraphExplorer'))
const SemanticRepoSearch = lazy(() => import('./pages/SemanticRepoSearch'))
const AdminAuditPage = lazy(() => import('./pages/AdminAuditPage'))

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
      <div className="flex items-center gap-3">
        <span className="h-3 w-3 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" />
        <span>Loading…</span>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <ErrorBoundary>
          <CommandPalette />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/app" element={<AppPage />} />
            <Route path="/architecture" element={<AnalysisShell needsFiles><ArchitectureDashboard /></AnalysisShell>} />
            <Route path="/executive" element={<AnalysisShell needsFiles><ExecutiveDashboard /></AnalysisShell>} />
            <Route path="/intelligence" element={<AnalysisShell><RepositoryIntelligenceDashboard /></AnalysisShell>} />
            <Route path="/impact" element={<AnalysisShell needsFiles><ChangeImpactAnalysis /></AnalysisShell>} />
            <Route path="/dependencies" element={<AnalysisShell needsFiles><DependencyExplorer /></AnalysisShell>} />
            <Route path="/dead-code" element={<AnalysisShell needsFiles><DeadCodeExplorer /></AnalysisShell>} />
            <Route path="/root-cause" element={<AnalysisShell needsFiles><RootCauseExplorer /></AnalysisShell>} />
            <Route path="/simulation" element={<AnalysisShell needsFiles><RepositorySimulation /></AnalysisShell>} />
            <Route path="/health" element={<AnalysisShell needsFiles><RepositoryHealthDashboard /></AnalysisShell>} />
            <Route path="/bug-intelligence" element={<AnalysisShell needsFiles><BugIntelligenceDashboard /></AnalysisShell>} />
            <Route path="/trend-analysis" element={<AnalysisShell sample="The app does not store past scans yet, so these trends are an example."><TrendAnalysisDashboard /></AnalysisShell>} />
            <Route path="/team-aggregation" element={<AnalysisShell needsFiles sample="Files are not linked to real teams yet, so this team split is an example."><TeamAggregationDashboard /></AnalysisShell>} />
            <Route path="/auto-remediation" element={<AnalysisShell needsFiles><AutoRemediationDashboard /></AnalysisShell>} />

            <Route path="/executive-v2" element={<AnalysisShell><ExecutiveEngineeringCenter /></AnalysisShell>} />
            <Route path="/timeline" element={<AnalysisShell sample="The app does not store past scans yet, so this history is an example."><EngineeringTimeline /></AnalysisShell>} />
            <Route path="/heatmap" element={<AnalysisShell needsFiles><RiskHeatmap /></AnalysisShell>} />
            <Route path="/onboarding" element={<AnalysisShell needsFiles><OnboardingDashboard /></AnalysisShell>} />
            <Route path="/migration" element={<AnalysisShell needsFiles><MigrationPlanner /></AnalysisShell>} />
            <Route path="/security-center" element={<AnalysisShell needsFiles><SecurityCommandCenter /></AnalysisShell>} />
            <Route path="/policy-studio" element={<AnalysisShell needsFiles><PolicyStudio /></AnalysisShell>} />
            <Route path="/compliance" element={<AnalysisShell needsFiles><ComplianceOverview /></AnalysisShell>} />
            <Route path="/workflow-monitor" element={<AnalysisShell><WorkflowMonitor /></AnalysisShell>} />
            <Route path="/workflow/pr-swarm" element={<AnalysisShell><PRReviewSwarm /></AnalysisShell>} />
            <Route path="/workflow/autofix" element={<AnalysisShell><AutoFixApproval /></AnalysisShell>} />
            <Route path="/workflow/release-captain" element={<AnalysisShell><ReleaseCaptain /></AnalysisShell>} />
            <Route path="/knowledge-graph" element={<AnalysisShell needsFiles><KnowledgeGraphExplorer /></AnalysisShell>} />
            <Route path="/repo-search" element={<AnalysisShell needsFiles><SemanticRepoSearch /></AnalysisShell>} />
            <Route path="/admin/audit" element={<AnalysisShell><AdminAuditPage /></AnalysisShell>} />
            <Route
              path="*"
              element={
                <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
                  <div className="text-center">
                    <h1 className="text-3xl font-semibold">404 — page not found</h1>
                    <p className="mt-2 text-slate-400">That page does not exist.</p>
                    <a href="/app" className="mt-6 inline-block rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-500">Open the editor</a>
                  </div>
                </div>
              }
            />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </ToastProvider>
    </BrowserRouter>
  )
}
