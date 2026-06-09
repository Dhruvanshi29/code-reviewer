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

import ExecutiveEngineeringCenter from './pages/ExecutiveEngineeringCenter'
import EngineeringTimeline from './pages/EngineeringTimeline'
import RiskHeatmap from './pages/RiskHeatmap'
import OnboardingDashboard from './pages/OnboardingDashboard'
import MigrationPlanner from './pages/MigrationPlanner'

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
        
        <Route path="/executive-v2" element={<ExecutiveEngineeringCenter />} />
        <Route path="/timeline" element={<EngineeringTimeline />} />
        <Route path="/heatmap" element={<RiskHeatmap />} />
        <Route path="/onboarding" element={<OnboardingDashboard />} />
        <Route path="/migration" element={<MigrationPlanner />} />
      </Routes>
    </BrowserRouter>
  )
}
