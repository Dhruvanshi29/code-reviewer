import axios from 'axios'
import type { ReviewResult, CodeIssue } from '../store/reviewStore'

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})

export const reviewCode = async (code: string, language: string): Promise<ReviewResult> => {
  const { data } = await api.post('/review', { code, language })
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

// V2 Engine Endpoints
export const getRepositoryMemory = async (repository_url: string, files: any[]) => {
  const { data } = await api.post('/repo/v2/memory', { repository_url, files })
  return data
}

export const getEngineeringTimeline = async (repository_url: string) => {
  const { data } = await api.post('/repo/v2/timeline', { repository_url })
  return data
}

export const getBugPrediction = async (files: any[]) => {
  const { data } = await api.post('/repo/v2/bug-prediction', { files })
  return data
}

export const getRiskHeatmap = async (files: any[]) => {
  const { data } = await api.post('/repo/v2/risk-heatmap', { files })
  return data
}

export const getOnboardingPlan = async (files: any[]) => {
  const { data } = await api.post('/repo/v2/onboarding', { files })
  return data
}

export const getMigrationPlan = async (migration_goal: string, files: any[]) => {
  const { data } = await api.post('/repo/v2/migration-planner', { migration_goal, files })
  return data
}

export const getEngineeringCost = async (files: any[]) => {
  const { data } = await api.post('/repo/v2/engineering-cost', { files })
  return data
}

// Bug Intelligence Engine Endpoints
export const getBugIntelligence = async (files: any[]) => {
  const { data } = await api.post('/repo/bug-intelligence', { files })
  return data
}

export const scanRepository = async (files: any[]) => {
  const { data } = await api.post('/repo/scan', { files })
  return data
}

export const analyzeFailurePropagation = async (files: any[], traversalData: any) => {
  const { data } = await api.post('/repo/failure-propagation', { files, traversal_data: traversalData })
  return data
}

export const analyzeCrossFileBugs = async (files: any[], traversalData: any) => {
  const { data } = await api.post('/repo/cross-file-bugs', { files, traversal_data: traversalData })
  return data
}

export const analyzeTrends = async (scanHistory: any[]) => {
  const { data } = await api.post('/repo/trend-analysis', { scan_history: scanHistory })
  return data
}

export const aggregateByTeam = async (files: any[], teamMapping: any) => {
  const { data } = await api.post('/repo/team-aggregation', { files, team_mapping: teamMapping })
  return data
}

export const getAutoRemediation = async (files: any[], issues: any[]) => {
  const { data } = await api.post('/repo/auto-remediation', { files, issues })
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

export const runSecurityScan = async (files: any[], policies: SecurityPolicy[] = [], asyncRun = true): Promise<SecurityScanResponse | JobStatusResponse> => {
  const { data } = await api.post('/platform/security/scan', {
    repository_key: 'frontend-session',
    files,
    policies,
    async_run: asyncRun,
  }, { validateStatus: (status) => status >= 200 && status < 300 })
  return data
}

export const getSecurityOverview = async (files: any[], policies: SecurityPolicy[] = []): Promise<SecurityScanResponse> => {
  const { data } = await api.post('/platform/security/overview', {
    repository_key: 'frontend-session',
    files,
    policies,
  })
  return data
}

export const buildKnowledgeGraph = async (files: any[], repositoryUrl = ''): Promise<KnowledgeGraphResponse> => {
  const { data } = await api.post('/platform/knowledge-graph/build', {
    repository_key: 'frontend-session',
    repository_url: repositoryUrl || undefined,
    files,
  })
  return data
}

export const getKnowledgeGraph = async (): Promise<KnowledgeGraphResponse> => {
  const { data } = await api.get('/platform/knowledge-graph', {
    params: { repository_key: 'frontend-session' },
  })
  return data
}

export const searchRepository = async (query: string, files: any[], topK = 8): Promise<SemanticSearchResponse> => {
  const { data } = await api.post('/platform/repo-search', {
    repository_key: 'frontend-session',
    query,
    files,
    top_k: topK,
  })
  return data
}

export const evaluatePolicies = async (files: any[], policies: SecurityPolicy[]): Promise<PolicyEvaluationResult[]> => {
  const { data } = await api.post('/platform/security/policies/evaluate', {
    repository_key: 'frontend-session',
    files,
    policies,
  })
  return data
}

export const submitAsyncAnalysis = async (files: any[]): Promise<JobStatusResponse> => {
  const { data } = await api.post('/platform/analysis/submit', {
    repository_key: 'frontend-session',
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
  const { data } = await api.get(`/platform/workflows/${workflowId}`)
  return data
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
      repository_key: filters.repositoryKey,
      limit: filters.limit,
    },
  })
  return data.workflows
}

export const startWorkflow = async (workflowType: WorkflowType, files: any[], context: Record<string, unknown> = {}, asyncRun = true): Promise<WorkflowResponse> => {
  const { data } = await api.post('/platform/workflows/start', {
    workflow_type: workflowType,
    repository_key: 'frontend-session',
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
  })
  return data
}

export const retryWorkflow = async (workflowId: string, comment = '', asyncRun = true): Promise<WorkflowResponse> => {
  const { data } = await api.post(`/platform/workflows/${workflowId}/retry`, {
    approver: 'frontend-user',
    comment,
    async_run: asyncRun,
  })
  return data
}

export const resumeWorkflow = async (workflowId: string, comment = '', asyncRun = true): Promise<WorkflowResponse> => {
  const { data } = await api.post(`/platform/workflows/${workflowId}/resume`, {
    approver: 'frontend-user',
    comment,
    async_run: asyncRun,
  })
  return data
}
