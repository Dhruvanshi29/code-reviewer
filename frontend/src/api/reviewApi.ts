import axios from 'axios'
import type { CodeIssue } from '../store/reviewStore'
import { supabase } from '../lib/supabase'

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  // Allows for a sleeping server (about a minute) plus the AI's own time.
  timeout: 180000,
  withCredentials: true,
})

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined
  const prefix = `${encodeURIComponent(name)}=`
  return document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length)
}

export async function getApiRequestHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    // The server creates its own request ID. Sending one from here made every
    // call fail CORS whenever the server was a version behind.
    'Content-Type': 'application/json',
  }
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (token) headers.Authorization = `Bearer ${token}`
  } catch {
    // Supabase optional; ignore if not configured.
  }
  const csrfToken = readCookie('csrf_token')
  if (csrfToken) headers['X-CSRF-Token'] = decodeURIComponent(csrfToken)
  return headers
}

// Attach identity and CSRF headers consistently.
api.interceptors.request.use(async (config) => {
  const headers = await getApiRequestHeaders()
  config.headers = config.headers ?? {}
  for (const [name, value] of Object.entries(headers)) {
    if (!config.headers[name]) config.headers[name] = value
  }
  return config
})

// Simple retry with exponential backoff for transient network / 5xx errors.
api.interceptors.response.use(undefined, async (error) => {
  const config = error.config ?? {}
  const status = error.response?.status
  const isRetryable =
    !error.response ||
    status === 429 ||
    (typeof status === 'number' && status >= 500 && status < 600)
  config.__retryCount = config.__retryCount ?? 0
  if (isRetryable && config.__retryCount < 2 && (config.method ?? 'get').toLowerCase() !== 'post') {
    config.__retryCount += 1
    const delay = 500 * Math.pow(2, config.__retryCount - 1)
    await new Promise((resolve) => setTimeout(resolve, delay))
    return api.request(config)
  }
  return Promise.reject(error)
})

type ProjectFiles = Array<{ name: string; content: string }>
const analysisCache = new WeakMap<ProjectFiles, Map<string, Promise<{ data: never }>>>()

/** POST an analysis once per loaded project. These calls are slow, so moving
 *  between dashboards reuses the answer until the files change. */
function analyze(path: string, body: Record<string, unknown>): Promise<{ data: never }> {
  const files = body.files as ProjectFiles | undefined
  const key = path + JSON.stringify({ ...body, files: undefined })
  const cached = files && analysisCache.get(files)?.get(key)
  if (cached) return cached
  const request = api.post<never>(path, body).catch((error: unknown) => {
    if (files) analysisCache.get(files)?.delete(key)
    throw error
  })
  if (files) {
    if (!analysisCache.has(files)) analysisCache.set(files, new Map())
    analysisCache.get(files)?.set(key, request)
  }
  return request
}

export interface ReviewCodeInput {
  code: string
  language: string
  files?: Array<{ name: string; content: string }>
  custom_instructions?: string
}

export const reviewCode = async (payload: ReviewCodeInput, signal?: AbortSignal): Promise<unknown> => {
  const { data } = await api.post('/review', payload, { signal })
  return data
}

export const detectLanguage = async (code: string): Promise<string> => {
  const { data } = await api.post('/detect-language', { code })
  return data.language
}

export const applyFix = async (code: string, issue: CodeIssue): Promise<string> => {
  const { data } = await api.post('/apply-fix', { code, issue })
  return data.fixed_code
}

export interface ArchitectureAnalysis {
  weakest_modules: string[]
  tightly_coupled_files: string[]
  scalability_risks: string[]
  maintainability_analysis: string
  recommendations: string[]
}

export interface ArchitectureRoadmap {
  future_plan: string
  refactoring_roadmap: Array<{ month: string; goal: string }>
  scalability_roadmap: Array<{ month: string; goal: string }>
  engineering_roadmap: Array<{ month: string; goal: string }>
}

export interface TechnicalDebt {
  maintainability_score: number
  code_quality_score: number
  complexity_score: number
  testability_score: number
  security_score: number
  overall_health_score: number
  top_issues: string[]
}

export interface DependencyMaps {
  file_dependencies: Record<string, string[]>
  module_dependencies: Record<string, string[]>
  service_dependencies: Record<string, string[]>
}

export interface DeadCodeItem {
  file_name: string
  entity_type: string
  entity_name: string
  confidence: number
  reason: string
}

export interface ChangeImpact {
  target_file: string
  affected_files: string[]
  affected_endpoints: string[]
  affected_workflows: string[]
  blast_radius: string
}

export interface RootCause {
  issue: string
  root_cause: string
  affected_files: string[]
  affected_modules: string[]
  recommended_fix: string
}

export interface Simulation {
  scenario: string
  failure_chain: string[]
  impact_level: string
}

export const getArchitecture = async (files: ProjectFiles): Promise<ArchitectureAnalysis> =>
  (await analyze('/repo/architecture', { files, intelligence: {} })).data

export const getRoadmap = async (files: ProjectFiles): Promise<ArchitectureRoadmap> =>
  (await analyze('/repo/roadmap', { files, intelligence: {} })).data

export const getTechnicalDebt = async (files: ProjectFiles): Promise<TechnicalDebt> =>
  (await analyze('/repo/technical-debt', { files, intelligence: {} })).data

export const getDependencyMaps = async (files: ProjectFiles): Promise<DependencyMaps> =>
  (await analyze('/repo/dependencies', { files })).data

export const getDeadCode = async (files: ProjectFiles): Promise<{ dead_code: DeadCodeItem[] }> =>
  (await analyze('/repo/dead-code', { files })).data

export const getChangeImpact = async (files: ProjectFiles, target_file: string): Promise<ChangeImpact> =>
  (await analyze('/repo/change-impact', { files, target_file })).data

export const getRootCause = async (files: ProjectFiles, issue: string): Promise<RootCause> =>
  (await analyze('/repo/root-cause', { files, issue })).data

export const simulateFailure = async (files: ProjectFiles, scenario: string): Promise<Simulation> =>
  (await analyze('/repo/simulate', { files, scenario, traversal_data: {} })).data

// V2 Engine Endpoints
export const getRepositoryMemory = async (repository_url: string, files: Array<{ name: string; content: string }>) => {
  const { data } = await analyze('/repo/v2/memory', { repository_url, files })
  return data
}

export const getEngineeringTimeline = async (repository_url: string) => {
  const { data } = await analyze('/repo/v2/timeline', { repository_url })
  return data
}

export const getBugPrediction = async (files: Array<{ name: string; content: string }>) => {
  const { data } = await analyze('/repo/v2/bug-prediction', { files })
  return data
}

export const getRiskHeatmap = async (files: Array<{ name: string; content: string }>) => {
  const { data } = await analyze('/repo/v2/risk-heatmap', { files })
  return data
}

export const getOnboardingPlan = async (files: Array<{ name: string; content: string }>) => {
  const { data } = await analyze('/repo/v2/onboarding', { files })
  return data
}

export const getMigrationPlan = async (migration_goal: string, files: Array<{ name: string; content: string }>) => {
  const { data } = await analyze('/repo/v2/migration-planner', { migration_goal, files })
  return data
}

export const getEngineeringCost = async (files: Array<{ name: string; content: string }>) => {
  const { data } = await analyze('/repo/v2/engineering-cost', { files })
  return data
}

export const getRepositoryHealth = async (files: Array<{ name: string; content: string }>) => {
  const { data } = await analyze('/repo/health', { files, traversal_data: {} })
  return data
}

export interface RepositoryAnalysis {
  overall_risk_score: number
  risk_level: string
  files_analyzed: number
  issues_found: number
  critical_issues: number
  high_risk_files: string[]
  medium_risk_files: string[]
  low_risk_files: string[]
}

export interface FileRiskMetrics {
  cyclomatic_complexity?: number
  file_size_lines?: number
  dependencies_count?: number
  incoming_imports?: number
  outgoing_imports?: number
  test_coverage?: number
  functions_count?: number
  classes_count?: number
}

export interface FileRisk {
  file: string
  risk_score: number
  risk_level: string
  confidence?: number
  reasons: string[]
  metrics?: FileRiskMetrics
}

export interface BugIntelligenceRecommendation {
  priority: string
  title: string
  description: string
  estimated_effort?: string
  business_impact?: string
  expected_improvement?: string
}

export interface BugIntelligenceData {
  repository_analysis: RepositoryAnalysis
  file_risks: FileRisk[]
  cross_file_findings?: Array<{
    issue_id?: string
    issue_type: string
    severity: string
    problem: string
    files_involved: string[]
    affected_functions?: string[]
    recommended_fix?: string
    estimated_fix_effort?: string
    security_risk?: string
    code_duplication_score?: number
  }>
  failure_propagation?: Array<{
    failure_point: string
    failure_type?: string
    direct_impact: string[]
    secondary_impact: string[]
    business_impact: string
    recovery_time_estimate: string
    cascading_risk?: string
    mitigation?: string
  }>
  root_causes?: Array<{
    issue: string
    root_cause: string
    affected_files: string[]
    recommended_fix: string
  }>
  health_scores: {
    security_score: number
    performance_score: number
    complexity_score: number
    maintainability_score: number
    testing_score: number
    architecture_score: number
    overall_engineering_health: number
  }
  recommendations: BugIntelligenceRecommendation[]
}

export interface RepositoryScanData {
  repository_structure: Record<string, unknown>
  module_analysis: {
    total_modules: number
    modules_with_tests: number
    modules_without_tests: number
    average_test_coverage: number
    most_complex_modules: string[]
    most_stable_modules: string[]
  }
  api_endpoints?: Array<{
    path: string
    method: string
    file: string
    dependencies: string[]
  }>
  database_access?: {
    files_with_db_operations: string[]
    tables_entities: string[]
    missing_indexes: string[]
  }
  environment_variables?: {
    detected: string[]
    hardcoded_secrets: string[]
  }
  shared_utilities?: Record<string, string[]>
}

export interface FailurePropagationData {
  failure_chains: Array<{
    failure_point: string
    failure_type?: string
    direct_impact: string[]
    secondary_impact: string[]
    business_impact: string
    recovery_time_estimate: string
    cascading_risk?: string
    mitigation?: string
  }>
  critical_paths: Array<{
    path: string
    sequence: string[]
    single_points_of_failure: string[]
    overall_reliability: string
  }>
  recommendations: BugIntelligenceRecommendation[]
}

export interface CrossFileBugsData {
  findings: Array<{
    issue_id?: string
    issue_type: string
    severity: string
    problem: string
    files_involved: string[]
    affected_functions?: string[]
    recommended_fix?: string
    estimated_fix_effort?: string
    security_risk?: string
    code_duplication_score?: number
  }>
  summary: Record<string, unknown>
}

export interface TrendAnalysisData {
  trend_summary: {
    overall_improvement: string
    risk_score_change: number
    health_score_change: number
    issue_reduction: number
    time_period: string
  }
  health_trends: Array<{
    metric: string
    current: number
    previous: number
    change: string
    trend: string
  }>
  risk_distribution: {
    critical_issues: { current: number; previous: number; change: string }
    high_issues: { current: number; previous: number; change: string }
    medium_issues: { current: number; previous: number; change: string }
    low_issues: { current: number; previous: number; change: string }
  }
  improvement_areas: string[]
  regression_areas: string[]
  predictions: {
    next_scan_risk_score: number
    expected_health_score: number
    time_to_critical: string
    recommendations: string[]
  }
}

export interface TeamMemberRisk {
  team_name: string
  files: string[]
  risk_score: number
  health_score: number
  critical_issues: number
  high_issues: number
  medium_issues: number
  top_issues: string[]
  recommendations: string[]
}

export interface TeamAggregationData {
  teams: TeamMemberRisk[]
  summary: {
    total_teams: number
    average_risk_score: number
    average_health_score: number
    total_critical_issues: number
    total_high_issues: number
    team_with_highest_risk: string
    team_with_lowest_risk: string
  }
}

export interface FixSuggestion {
  issue_id: string
  file: string
  issue_type: string
  current_code: string
  suggested_fix: string
  fix_type: string
  confidence: number
  estimated_effort: string
  risk_reduction: string
}

export interface AutoRemediationData {
  fixes: FixSuggestion[]
  summary: {
    total_fixes: number
    critical_fixes: number
    high_fixes: number
    medium_fixes: number
    total_effort: string
    estimated_risk_reduction: string
    auto_fixable: boolean
  }
}

// Bug Intelligence Engine Endpoints
export const getBugIntelligence = async (files: Array<{ name: string; content: string }>): Promise<BugIntelligenceData> => {
  const { data } = await analyze('/repo/bug-intelligence', { files })
  return data
}

export const scanRepository = async (files: Array<{ name: string; content: string }>): Promise<RepositoryScanData> => {
  const { data } = await analyze('/repo/scan', { files })
  return data
}

export const analyzeFailurePropagation = async (files: Array<{ name: string; content: string }>, traversalData: Record<string, unknown>): Promise<FailurePropagationData> => {
  const { data } = await analyze('/repo/failure-propagation', { files, traversal_data: traversalData })
  return data
}

export const analyzeCrossFileBugs = async (files: Array<{ name: string; content: string }>, traversalData: Record<string, unknown>): Promise<CrossFileBugsData> => {
  const { data } = await analyze('/repo/cross-file-bugs', { files, traversal_data: traversalData })
  return data
}

export const analyzeTrends = async (scanHistory: Array<Record<string, unknown>>): Promise<TrendAnalysisData> => {
  const { data } = await analyze('/repo/trend-analysis', { scan_history: scanHistory })
  return data
}

export const aggregateByTeam = async (files: Array<{ name: string; content: string }>, teamMapping: Record<string, string>): Promise<TeamAggregationData> => {
  const { data } = await analyze('/repo/team-aggregation', { files, team_mapping: teamMapping })
  return data
}

export const getAutoRemediation = async (files: Array<{ name: string; content: string }>, issues: Array<Record<string, unknown>>): Promise<AutoRemediationData> => {
  const { data } = await analyze('/repo/auto-remediation', { files, issues })
  return data
}

export interface EvidenceRecord {
  source: string
  file_path: string
  line_start?: number | null
  line_end?: number | null
  snippet: string
  extractor: string
  relevance_score: number
}

export interface CommonFinding {
  id: string
  type: string
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info'
  title: string
  summary: string
  file_path: string
  line_start?: number | null
  line_end?: number | null
  snippet: string
  confidence_score: number
  reasoning: string
  suggested_fix: string
  tags: string[]
  evidence: EvidenceRecord[]
}

export interface SecurityPolicy {
  name: string
  description: string
  rules: Array<{ rule_type: 'max_severity' | 'blocked_tag' | 'required_scan'; value: string }>
}

export interface SecurityOverview {
  total_findings: number
  critical: number
  high: number
  medium: number
  low: number
  info: number
  scans_run: string[]
  changed_files: string[]
  cached: boolean
  policy_failures: number
}

export interface SecurityScanResponse {
  scan_id: string
  repository_key: string
  findings: CommonFinding[]
  sbom: { components?: Array<Record<string, unknown>> }
  overview: SecurityOverview
  redaction_summary: Record<string, number>
  policy_results: PolicyEvaluationResult[]
  snapshot_key?: string | null
}

export interface JobStatusResponse {
  id: string
  job_type: string
  status: string
  progress: number
  message: string
  result: Record<string, unknown>
  error?: string | null
  created_at: string
  updated_at?: string | null
}

export type WorkflowType = 'pr_review_swarm' | 'auto_fix_verifier' | 'release_captain'
export type WorkflowStatus = 'queued' | 'running' | 'waiting_approval' | 'completed' | 'rejected' | 'failed' | 'pending'

export interface WorkflowResponse {
  id: string
  workflow_type: WorkflowType
  status: WorkflowStatus
  requires_approval: boolean
  execution_state: {
    workflow_id: string
    workflow_type: WorkflowType
    status: WorkflowStatus
    current_step_index: number
    requires_approval: boolean
    context: Record<string, unknown>
  }
  context: Record<string, unknown>
  result: Record<string, unknown>
  steps: Array<{ id: string; name: string; order_index: number; status: WorkflowStatus; approval_required: boolean; details: Record<string, unknown> }>
  created_at: string
  updated_at?: string | null
}

export interface PolicyEvaluationResult {
  id: string
  policy_name: string
  passed: boolean
  summary: string
  violations: Array<{ rule_type: string; message: string; finding_ids: string[] }>
}

export interface KnowledgeGraphNode {
  id: string
  type: 'file' | 'function' | 'class' | 'dependency' | 'api' | 'test' | 'owner'
  name: string
  file_path: string
  line_start?: number | null
  line_end?: number | null
  snippet: string
  metadata: Record<string, unknown>
  evidence: EvidenceRecord[]
}

export interface KnowledgeGraphEdge {
  source_id: string
  target_id: string
  type: string
  confidence_score: number
  reasoning: string
  evidence: EvidenceRecord[]
}

export interface KnowledgeGraphResponse {
  snapshot_id: string
  repository_key: string
  nodes: KnowledgeGraphNode[]
  edges: KnowledgeGraphEdge[]
  summary: {
    node_counts: Record<string, number>
    edge_counts: Record<string, number>
    critical_files: string[]
    important_apis: string[]
    files_riskier: string[]
  }
  generated_at: string
}

export interface SemanticSearchResult {
  id: string
  node_id: string
  node_type: string
  title: string
  summary: string
  file_path: string
  line_start?: number | null
  line_end?: number | null
  snippet: string
  score: number
  reasoning: string
  tags: string[]
  evidence: EvidenceRecord[]
}

export interface SemanticSearchResponse {
  repository_key: string
  query: string
  graph_snapshot_id: string
  index_id: string
  results: SemanticSearchResult[]
}

export const runSecurityScan = async (files: Array<{ name: string; content: string }>, policies: SecurityPolicy[] = [], asyncRun = true): Promise<SecurityScanResponse | JobStatusResponse> => {
  const { data } = await api.post('/platform/security/scan', {
    repository_key: clientKey(),
    files,
    policies,
    async_run: asyncRun,
  }, { validateStatus: (status) => status >= 200 && status < 300 })
  return data
}

export const getSecurityOverview = async (files: Array<{ name: string; content: string }>, policies: SecurityPolicy[] = []): Promise<SecurityScanResponse> => {
  const { data } = await api.post('/platform/security/overview', {
    repository_key: clientKey(),
    files,
    policies,
  })
  return data
}

export const buildKnowledgeGraph = async (files: Array<{ name: string; content: string }>, repositoryUrl = ''): Promise<KnowledgeGraphResponse> => {
  const { data } = await api.post('/platform/knowledge-graph/build', {
    repository_key: clientKey(),
    repository_url: repositoryUrl || undefined,
    files,
  })
  return data
}

export const getKnowledgeGraph = async (): Promise<KnowledgeGraphResponse> => {
  const { data } = await api.get('/platform/knowledge-graph', {
    params: { repository_key: clientKey() },
  })
  return data
}

export const searchRepository = async (query: string, files: Array<{ name: string; content: string }>, topK = 8): Promise<SemanticSearchResponse> => {
  const { data } = await api.post('/platform/repo-search', {
    repository_key: clientKey(),
    query,
    files,
    top_k: topK,
  })
  return data
}

export const evaluatePolicies = async (files: Array<{ name: string; content: string }>, policies: SecurityPolicy[]): Promise<PolicyEvaluationResult[]> => {
  const { data } = await api.post('/platform/security/policies/evaluate', {
    repository_key: clientKey(),
    files,
    policies,
  })
  return data
}

export const submitAsyncAnalysis = async (files: Array<{ name: string; content: string }>): Promise<JobStatusResponse> => {
  const { data } = await api.post('/platform/analysis/submit', {
    repository_key: clientKey(),
    files,
    analysis_type: 'security_scan',
  })
  return data
}

export const getJobStatus = async (jobId: string): Promise<JobStatusResponse> => {
  const { data } = await api.get(`/platform/jobs/${jobId}`)
  return data
}

export const getWorkflow = async (workflowId: string): Promise<WorkflowResponse> => {
  const { data } = await api.get(`/platform/workflows/${workflowId}`, { params: { repository_key: clientKey() } })
  return data
}

/** A random id kept in this browser, so a visitor sees only their own work. */
export const clientKey = (): string => {
  const existing = localStorage.getItem('cs_client')
  if (existing) return existing
  const value = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  localStorage.setItem('cs_client', value)
  return value
}

export const listWorkflows = async (filters: {
  workflowType?: WorkflowType
  status?: WorkflowStatus
  search?: string
  repositoryKey?: string
  limit?: number
} = {}): Promise<WorkflowResponse[]> => {
  const { data } = await api.get('/platform/workflows', {
    params: {
      workflow_type: filters.workflowType,
      status: filters.status,
      search: filters.search,
      repository_key: filters.repositoryKey ?? clientKey(),
      limit: filters.limit,
    },
  })
  return data.workflows
}

export const startWorkflow = async (workflowType: WorkflowType, files: Array<{ name: string; content: string }>, context: Record<string, unknown> = {}, asyncRun = true): Promise<WorkflowResponse> => {
  const { data } = await api.post('/platform/workflows/start', {
    workflow_type: workflowType,
    repository_key: clientKey(),
    files,
    context,
    async_run: asyncRun,
  })
  return data
}

export const approveWorkflow = async (workflowId: string, approved: boolean, comment = ''): Promise<WorkflowResponse> => {
  const { data } = await api.post(`/platform/workflows/${workflowId}/approve`, {
    approved,
    approver: 'frontend-user',
    comment,
  }, { params: { repository_key: clientKey() } })
  return data
}

export const retryWorkflow = async (workflowId: string, comment = '', asyncRun = true): Promise<WorkflowResponse> => {
  const { data } = await api.post(`/platform/workflows/${workflowId}/retry`, {
    approver: 'frontend-user',
    comment,
    async_run: asyncRun,
  }, { params: { repository_key: clientKey() } })
  return data
}

export const resumeWorkflow = async (workflowId: string, comment = '', asyncRun = true): Promise<WorkflowResponse> => {
  const { data } = await api.post(`/platform/workflows/${workflowId}/resume`, {
    approver: 'frontend-user',
    comment,
    async_run: asyncRun,
  }, { params: { repository_key: clientKey() } })
  return data
}

// ── Admin API ────────────────────────────────────────────────────────────

export const adminListAuditLogs = async (params: {
  limit?: number
  offset?: number
  action?: string
  actor_subject?: string
  outcome?: string
} = {}) => {
  const { data } = await api.get('/admin/audit', { params })
  return data
}

export const adminGetCostSummary = async (days = 30) => {
  const { data } = await api.get('/admin/cost', { params: { days } })
  return data
}

export const adminGetCacheStats = async () => {
  const { data } = await api.get('/admin/cache')
  return data
}

export const adminGetReplay = async (requestId: string) => {
  const { data } = await api.get(`/admin/replay/${encodeURIComponent(requestId)}`)
  return data
}

export const getDeepHealth = async () => {
  const { data } = await api.get('/health/deep')
  return data
}
