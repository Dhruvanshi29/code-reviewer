import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { languageFromName } from '../lib/languages'

export interface CodeIssue {
  line: number
  category: string
  severity: 'High' | 'Medium' | 'Low'
  problem: string
  suggestion: string
}

export interface ScoreBreakdown {
  bugs: number
  security: number
  performance: number
  style: number
  best_practices: number
}

export interface ReviewResult {
  overall_score: number
  language: string
  summary: string
  scores: ScoreBreakdown
  issues: CodeIssue[]
  engine?: 'ai' | 'static' | 'mock'
}

export interface HistoryEntry {
  id: string
  language: string
  score: number
  summary: string
  timestamp: number
  code: string
  review: ReviewResult
}

export interface FileEntry {
  name: string
  content: string
}

type SeverityFilter = 'All' | 'High' | 'Medium' | 'Low'

interface ReviewStore {
  code: string
  language: string
  
  // Multi-file support
  files: FileEntry[]
  /** Project file shown in the editor. Edits are saved back to it. */
  activeFile: string | null

  // Custom Instructions
  customInstructions: string
  
  review: ReviewResult | null
  isLoading: boolean
  isFixing: boolean
  fixedCode: string | null
  showComparison: boolean
  error: string | null

  // Dark Mode
  darkMode: boolean

  // Review History
  history: HistoryEntry[]
  showHistory: boolean

  // Auth User
  user: import('@supabase/supabase-js').User | null

  // Highlight line in Monaco
  highlightLine: number | null

  // Severity filter
  severityFilter: SeverityFilter

  setCode: (code: string) => void
  setLanguage: (lang: string) => void
  setFiles: (files: FileEntry[]) => void
  openFile: (name: string) => void
  setCustomInstructions: (inst: string) => void
  setReview: (review: ReviewResult) => void
  setLoading: (v: boolean) => void
  setFixing: (v: boolean) => void
  setFixedCode: (code: string | null) => void
  setShowComparison: (v: boolean) => void
  setError: (err: string | null) => void
  reset: () => void

  toggleDarkMode: () => void
  toggleHistory: () => void
  
  // Supabase Auth & DB
  setUser: (user: import('@supabase/supabase-js').User | null) => void
  fetchHistory: () => Promise<void>
  addToHistory: (entry: HistoryEntry) => Promise<void>
  removeFromHistory: (id: string) => Promise<void>
  clearHistory: () => void
  restoreFromHistory: (entry: HistoryEntry) => void

  setHighlightLine: (line: number | null) => void
  setSeverityFilter: (filter: SeverityFilter) => void
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    // ignore error
    return fallback
  }
}

function saveToStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore error
  }
}

export const useReviewStore = create<ReviewStore>((set, get) => ({
  code: `# Sample Python code - paste your own or modify this
import sqlite3

def get_user(user_id):
    conn = sqlite3.connect('users.db')
    cursor = conn.cursor()
    # SQL injection risk here!
    query = "SELECT * FROM users WHERE id = " + user_id
    cursor.execute(query)
    result = cursor.fetchone()
    conn.close()
    return result

def calculate_average(numbers):
    total = 0
    for n in numbers:
        total = total + n
    # Division without zero check
    return total / len(numbers)
`,
  language: 'python',
  files: [],
  activeFile: null,
  customInstructions: '',
  review: null,
  isLoading: false,
  isFixing: false,
  fixedCode: null,
  showComparison: false,
  error: null,

  darkMode: loadFromStorage('cs_darkMode', true),
  history: loadFromStorage<HistoryEntry[]>('cs_history', []),
  showHistory: false,
  user: null,
  highlightLine: null,
  severityFilter: 'All',

  setCode: (code) => set((s) => {
    const current = s.files.find((f) => f.name === s.activeFile)
    if (!current || current.content === code) return { code }
    return { code, files: s.files.map((f) => (f === current ? { ...f, content: code } : f)) }
  }),
  setLanguage: (language) => set({ language }),
  setFiles: (files) => set((s) => ({
    files,
    activeFile: files.some((f) => f.name === s.activeFile) ? s.activeFile : null,
  })),
  openFile: (name) => {
    const file = get().files.find((f) => f.name === name)
    if (!file) return
    // Findings belong to the file they were made for.
    get().reset()
    set({ activeFile: name, code: file.content, language: languageFromName(name) })
  },
  setCustomInstructions: (customInstructions) => set({ customInstructions }),
  setReview: (review) => set({ review }),
  setLoading: (isLoading) => set({ isLoading }),
  setFixing: (isFixing) => set({ isFixing }),
  setFixedCode: (fixedCode) => set({ fixedCode }),
  setShowComparison: (showComparison) => set({ showComparison }),
  setError: (error) => set({ error }),
  reset: () => set({ review: null, error: null, fixedCode: null, showComparison: false, highlightLine: null }),

  toggleDarkMode: () => {
    const next = !get().darkMode
    set({ darkMode: next })
    saveToStorage('cs_darkMode', next)
    document.documentElement.classList.toggle('dark', next)
  },

  toggleHistory: () => set((s) => ({ showHistory: !s.showHistory })),

  setUser: (user) => {
    set({ user })
    if (user) {
      get().fetchHistory()
    } else {
      // Revert to local storage history on sign out
      set({ history: loadFromStorage<HistoryEntry[]>('cs_history', []) })
    }
  },

  fetchHistory: async () => {
    const user = get().user
    if (!user) return
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20)

      if (!error && data) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const mappedHistory = data.map((row: any) => ({
          id: row.id,
          language: row.language,
          score: row.score,
          summary: row.summary,
          timestamp: new Date(row.created_at).getTime(),
          code: row.code,
          review: row.review_data,
        }))
        set({ history: mappedHistory })
        saveToStorage('cs_history', mappedHistory)
      } else if (error) {
        console.warn("Failed to fetch history from Supabase:", error)
      }
    } catch (err) {
      console.warn("Failed to fetch history from Supabase:", err)
    }
  },

  addToHistory: async (entry) => {
    // Add locally for fast UI and persist in localStorage as a fallback
    const current = get().history
    const updated = [entry, ...current].slice(0, 20)
    set({ history: updated })
    saveToStorage('cs_history', updated)

    // Save to Supabase if logged in
    const user = get().user
    if (user) {
      try {
        const { error } = await supabase.from('reviews').insert({
          id: entry.id,
          user_id: user.id,
          language: entry.language,
          score: entry.score,
          summary: entry.summary,
          code: entry.code,
          review_data: entry.review,
        })
        if (error) {
          console.warn("Failed to insert history entry in Supabase:", error)
        }
      } catch (err) {
        console.warn("Failed to insert history entry in Supabase:", err)
      }
    }
  },

  removeFromHistory: async (id) => {
    const updated = get().history.filter(h => h.id !== id)
    set({ history: updated })
    saveToStorage('cs_history', updated)

    const user = get().user
    if (user) {
      try {
        const { error } = await supabase.from('reviews').delete().eq('id', id)
        if (error) {
          console.warn("Failed to delete history entry from Supabase:", error)
        }
      } catch (err) {
        console.warn("Failed to delete history entry from Supabase:", err)
      }
    }
  },

  clearHistory: () => {
    set({ history: [] })
    saveToStorage('cs_history', [])
  },

  restoreFromHistory: (entry) => {
    set({
      activeFile: null,
      code: entry.code,
      language: entry.language,
      review: entry.review,
      showHistory: false,
      highlightLine: null,
      fixedCode: null,
      showComparison: false,
      error: null,
    })
  },

  setHighlightLine: (highlightLine) => set({ highlightLine }),
  setSeverityFilter: (severityFilter) => set({ severityFilter }),
}))

const initialDark = loadFromStorage('cs_darkMode', true)
if (initialDark) document.documentElement.classList.add('dark')
