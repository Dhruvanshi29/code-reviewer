import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import CommandPalette from './components/CommandPalette'
import { ToastProvider } from './lib/toast'

// Keep the landing page eager; load the editor only when /app is opened.
import LandingPage from './pages/LandingPage'

// All secondary dashboards are code-split via React.lazy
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
            <Route path="/architecture" element={<ArchitectureDashboard />} />
            <Route path="/executive" element={<ExecutiveDashboard />} />
            <Route path="/intelligence" element={<RepositoryIntelligenceDashboard />} />
            <Route path="/impact" element={<ChangeImpactAnalysis />} />
            <Route path="/dependencies" element={<DependencyExplorer />} />
            <Route path="/dead-code" element={<DeadCodeExplorer />} />
            <Route path="/root-cause" element={<RootCauseExplorer />} />
            <Route path="/simulation" element={<RepositorySimulation />} />
            <Route path="/health" element={<RepositoryHealthDashboard />} />
            <Route path="/bug-intelligence" element={<BugIntelligenceDashboard />} />
            <Route path="/trend-analysis" element={<TrendAnalysisDashboard />} />
            <Route path="/team-aggregation" element={<TeamAggregationDashboard />} />
            <Route path="/auto-remediation" element={<AutoRemediationDashboard />} />

            <Route path="/executive-v2" element={<ExecutiveEngineeringCenter />} />
            <Route path="/timeline" element={<EngineeringTimeline />} />
            <Route path="/heatmap" element={<RiskHeatmap />} />
            <Route path="/onboarding" element={<OnboardingDashboard />} />
            <Route path="/migration" element={<MigrationPlanner />} />
            <Route path="/security-center" element={<SecurityCommandCenter />} />
            <Route path="/policy-studio" element={<PolicyStudio />} />
            <Route path="/compliance" element={<ComplianceOverview />} />
            <Route path="/workflow-monitor" element={<WorkflowMonitor />} />
            <Route path="/workflow/pr-swarm" element={<PRReviewSwarm />} />
            <Route path="/workflow/autofix" element={<AutoFixApproval />} />
            <Route path="/workflow/release-captain" element={<ReleaseCaptain />} />
            <Route path="/knowledge-graph" element={<KnowledgeGraphExplorer />} />
            <Route path="/repo-search" element={<SemanticRepoSearch />} />
            <Route path="/admin/audit" element={<AdminAuditPage />} />
            <Route
              path="*"
              element={
                <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
                  <div className="text-center">
                    <h1 className="text-3xl font-semibold">404 — page not found</h1>
                    <p className="mt-2 text-slate-400">The route you followed does not exist.</p>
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
