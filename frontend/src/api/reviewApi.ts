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
