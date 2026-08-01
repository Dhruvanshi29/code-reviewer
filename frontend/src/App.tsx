import { BrowserRouter, Routes, Route } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import AppPage from './pages/AppPage'
import ArchitectureDashboard from './pages/ArchitectureDashboard'
import ExecutiveDashboard from './pages/ExecutiveDashboard'
import RepositoryIntelligenceDashboard from './pages/RepositoryIntelligenceDashboard'
import ChangeImpactAnalysis from './pages/ChangeImpactAnalysis'
import DependencyExplorer from './pages/DependencyExplorer'
import DeadCodeExplorer from './pages/DeadCodeExplorer'
import RootCauseExplorer from './pages/RootCauseExplorer'
import RepositorySimulation from './pages/RepositorySimulation'
import RepositoryHealthDashboard from './pages/RepositoryHealthDashboard'
import BugIntelligenceDashboard from './pages/BugIntelligenceDashboard'
import TrendAnalysisDashboard from './pages/TrendAnalysisDashboard'
import TeamAggregationDashboard from './pages/TeamAggregationDashboard'
import AutoRemediationDashboard from './pages/AutoRemediationDashboard'

import ExecutiveEngineeringCenter from './pages/ExecutiveEngineeringCenter'
import EngineeringTimeline from './pages/EngineeringTimeline'
import RiskHeatmap from './pages/RiskHeatmap'
import OnboardingDashboard from './pages/OnboardingDashboard'
import MigrationPlanner from './pages/MigrationPlanner'
import SecurityCommandCenter from './pages/SecurityCommandCenter'
import PolicyStudio from './pages/PolicyStudio'
import ComplianceOverview from './pages/ComplianceOverview'
import WorkflowMonitor from './pages/WorkflowMonitor'
import PRReviewSwarm from './pages/PRReviewSwarm'
import AutoFixApproval from './pages/AutoFixApproval'
import ReleaseCaptain from './pages/ReleaseCaptain'
import KnowledgeGraphExplorer from './pages/KnowledgeGraphExplorer'
import SemanticRepoSearch from './pages/SemanticRepoSearch'

export default function App() {
  return (
    <BrowserRouter>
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
      </Routes>
    </BrowserRouter>
  )
}
