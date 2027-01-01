import { lazy, Suspense } from 'react'
import { BrowserRouter, Link, Navigate, Routes, Route } from 'react-router-dom'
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
const EngineeringTimeline = lazy(() => import('./pages/EngineeringTimeline'))
const RiskHeatmap = lazy(() => import('./pages/RiskHeatmap'))
const OnboardingDashboard = lazy(() => import('./pages/OnboardingDashboard'))
const MigrationPlanner = lazy(() => import('./pages/MigrationPlanner'))
const SecurityCommandCenter = lazy(() => import('./pages/SecurityCommandCenter'))
const PolicyStudio = lazy(() => import('./pages/PolicyStudio'))
const ComplianceOverview = lazy(() => import('./pages/ComplianceOverview'))
const WorkflowMonitor = lazy(() => import('./pages/WorkflowMonitor'))
const WorkflowPage = lazy(() => import('./pages/WorkflowPage'))
const KnowledgeGraphExplorer = lazy(() => import('./pages/KnowledgeGraphExplorer'))
const SemanticRepoSearch = lazy(() => import('./pages/SemanticRepoSearch'))
const AdminAuditPage = lazy(() => import('./pages/AdminAuditPage'))
const PrivacyPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.PrivacyPage })))
const TermsPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.TermsPage })))

function RouteFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-20" role="status">
      <span className="sr-only">Loading</span>
      <div className="skeleton h-9 w-64" />
      <div className="skeleton h-4 w-full max-w-lg" />
      <div className="skeleton h-40" />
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

            <Route path="/executive-v2" element={<Navigate to="/intelligence" replace />} />
            <Route path="/timeline" element={<AnalysisShell sample="The app does not store past scans yet, so this history is an example."><EngineeringTimeline /></AnalysisShell>} />
            <Route path="/heatmap" element={<AnalysisShell needsFiles><RiskHeatmap /></AnalysisShell>} />
            <Route path="/onboarding" element={<AnalysisShell needsFiles><OnboardingDashboard /></AnalysisShell>} />
            <Route path="/migration" element={<AnalysisShell needsFiles><MigrationPlanner /></AnalysisShell>} />
            <Route path="/security-center" element={<AnalysisShell needsFiles><SecurityCommandCenter /></AnalysisShell>} />
            <Route path="/policy-studio" element={<AnalysisShell needsFiles><PolicyStudio /></AnalysisShell>} />
            <Route path="/compliance" element={<AnalysisShell needsFiles><ComplianceOverview /></AnalysisShell>} />
            <Route path="/workflow-monitor" element={<AnalysisShell><WorkflowMonitor /></AnalysisShell>} />
            <Route path="/workflow/pr-swarm" element={<AnalysisShell><WorkflowPage key="pr" type="pr_review_swarm" /></AnalysisShell>} />
            <Route path="/workflow/autofix" element={<AnalysisShell><WorkflowPage key="fix" type="auto_fix_verifier" /></AnalysisShell>} />
            <Route path="/workflow/release-captain" element={<AnalysisShell><WorkflowPage key="release" type="release_captain" /></AnalysisShell>} />
            <Route path="/knowledge-graph" element={<AnalysisShell needsFiles><KnowledgeGraphExplorer /></AnalysisShell>} />
            <Route path="/repo-search" element={<AnalysisShell needsFiles><SemanticRepoSearch /></AnalysisShell>} />
            <Route path="/admin/audit" element={<AnalysisShell><AdminAuditPage /></AnalysisShell>} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route
              path="*"
              element={
                <main className="mx-auto max-w-prose px-4 py-20">
                  <h1 className="text-3xl font-bold text-white">This page does not exist</h1>
                  <p className="mt-3 text-neutral-300">The link may be old or mistyped. Your code is still saved in the editor.</p>
                  <Link to="/app" className="btn-primary tap mt-6">Open the editor</Link>
                </main>
              }
            />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </ToastProvider>
    </BrowserRouter>
  )
}
