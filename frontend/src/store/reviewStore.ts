import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { AUTO_LANGUAGE, languageFromName } from '../lib/languages'

export interface CodeIssue {
  line: number
  category: string
  severity: 'High' | 'Medium' | 'Low'
  problem: string
  suggestion: string
  /** The user accepted a fix for it after this review. */
  fixed?: boolean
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

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

/** Kept here so a conversation survives switching tabs or pages. */
export interface Chat {
  messages: ChatMessage[]
  draft: string
  busy: boolean
  error: string | null
}

/** What the editor needs to come back exactly as it was. */
type Workspace = Pick<ReviewStore, 'code' | 'language' | 'files' | 'activeFile' | 'customInstructions' | 'review'>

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
  /** Proposed fix, shown as a comparison until it is accepted or discarded. */
  fixedCode: string | null
  fixedIssue: CodeIssue | null
  error: string | null

  chat: Chat

  // Review History
  history: HistoryEntry[]
  showHistory: boolean

  // Auth User
  user: import('@supabase/supabase-js').User | null

  // Highlight line in Monaco
  highlightLine: number | null
  /** Line to show once the editor is open, set by links from other pages. */
  pendingLine: number | null

  setCode: (code: string) => void
  setLanguage: (lang: string) => void
  setFiles: (files: FileEntry[]) => void
  openFile: (name: string, line?: number) => void
  setCustomInstructions: (inst: string) => void
  setReview: (review: ReviewResult) => void
  setLoading: (v: boolean) => void
  setFixing: (v: boolean) => void
  proposeFix: (code: string, issue: CodeIssue) => void
  acceptFix: () => void
  discardFix: () => void
  setError: (err: string | null) => void
  reset: () => void

  updateChat: (change: Partial<Chat> | ((chat: Chat) => Partial<Chat>)) => void
  workspace: () => Workspace
  restoreWorkspace: (workspace: Workspace) => void
  toggleHistory: () => void

  // Supabase Auth & DB
  setUser: (user: import('@supabase/supabase-js').User | null) => void
  fetchHistory: () => Promise<void>
  addToHistory: (entry: HistoryEntry) => Promise<void>
  removeFromHistory: (id: string) => Promise<void>
  clearHistory: () => void
  setHistory: (history: HistoryEntry[]) => void
  restoreFromHistory: (entry: HistoryEntry) => void

  setHighlightLine: (line: number | null) => void
  clearPendingLine: () => void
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

const SAMPLE_CODE = `# Sample Python code - paste your own or modify this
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
`

const DRAFT_KEY = 'cs_draft'

export const useReviewStore = create<ReviewStore>((set, get) => ({
  code: SAMPLE_CODE,
  language: AUTO_LANGUAGE,
  files: [],
  activeFile: null,
  customInstructions: '',
  review: null,
  ...loadFromStorage<Partial<Workspace>>(DRAFT_KEY, {}),
  isLoading: false,
  isFixing: false,
  fixedCode: null,
  fixedIssue: null,
  error: null,
  chat: { messages: [], draft: '', busy: false, error: null },

  history: loadFromStorage<HistoryEntry[]>('cs_history', []),
  showHistory: false,
  user: null,
  highlightLine: null,
  pendingLine: null,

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
  openFile: (name, line) => {
    const file = get().files.find((f) => f.name === name)
    if (!file) return
    set({ pendingLine: line ?? null })
    if (name === get().activeFile) return
    // Findings belong to the file they were made for.
    get().reset()
    set({ activeFile: name, code: file.content, language: languageFromName(name) })
  },
  setCustomInstructions: (customInstructions) => set({ customInstructions }),
  setReview: (review) => set({ review }),
  setLoading: (isLoading) => set({ isLoading }),
  setFixing: (isFixing) => set({ isFixing }),
  proposeFix: (fixedCode, fixedIssue) => set({ fixedCode, fixedIssue }),
  acceptFix: () => {
    const { fixedCode, fixedIssue, review, setCode } = get()
    if (fixedCode === null) return
    setCode(fixedCode)
    set({
      fixedCode: null,
      fixedIssue: null,
      highlightLine: null,
      review: review && { ...review, issues: review.issues.map((i) => (i === fixedIssue ? { ...i, fixed: true } : i)) },
    })
  },
  discardFix: () => set({ fixedCode: null, fixedIssue: null }),
  setError: (error) => set({ error }),
  reset: () => set({ review: null, error: null, fixedCode: null, fixedIssue: null, highlightLine: null }),

  updateChat: (change) => set((s) => ({ chat: { ...s.chat, ...(typeof change === 'function' ? change(s.chat) : change) } })),

  workspace: () => {
    const { code, language, files, activeFile, customInstructions, review } = get()
    return { code, language, files, activeFile, customInstructions, review }
  },
  restoreWorkspace: (workspace) => set({ ...workspace, error: null, fixedCode: null, fixedIssue: null, highlightLine: null }),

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
    const updated = [entry, ...current].sort((a, b) => b.timestamp - a.timestamp).slice(0, 20)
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

  clearHistory: () => get().setHistory([]),
  setHistory: (history) => {
    set({ history })
    saveToStorage('cs_history', history)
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
      fixedIssue: null,
      error: null,
    })
  },

  setHighlightLine: (highlightLine) => set({ highlightLine }),
  clearPendingLine: () => set({ pendingLine: null }),
}))

// Autosave, so a refresh or a closed tab loses nothing.
// shortcut: localStorage holds about 5 MB; a project over that is not saved, move to IndexedDB if people hit it.
let saveTimer: ReturnType<typeof setTimeout> | undefined
useReviewStore.subscribe((s, previous) => {
  if (s.code === previous.code && s.language === previous.language && s.files === previous.files && s.activeFile === previous.activeFile
    && s.customInstructions === previous.customInstructions && s.review === previous.review) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => saveToStorage(DRAFT_KEY, s.workspace()), 400)
})
window.addEventListener('pagehide', () => saveToStorage(DRAFT_KEY, useReviewStore.getState().workspace()))
