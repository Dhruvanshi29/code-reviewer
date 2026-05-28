import axios from 'axios'
import type { ReviewResult, CodeIssue } from '../store/reviewStore'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: BASE_URL,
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
