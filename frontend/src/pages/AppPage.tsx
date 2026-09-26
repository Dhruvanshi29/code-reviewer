import { useEffect, useCallback, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import Editor, { DiffEditor, type OnMount } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import JSZip from 'jszip'
import {
  Code2, Play, RefreshCw, ArrowLeft, Columns,
  ChevronDown, AlertCircle, History,
  Upload, LogIn, LogOut, MessageSquare, ListTodo, Settings, GitBranch, FolderOpen, FileArchive, LayoutGrid
} from 'lucide-react'

import { useReviewStore } from '../store/reviewStore'
import { supabase } from '../lib/supabase'
import ScoreCards from '../components/ScoreCards'
import IssuesList from '../components/IssuesList'
import ExportButtons from '../components/ExportButtons'
import LoadingSkeleton from '../components/LoadingSkeleton'
import HistorySidebar from '../components/HistorySidebar'
import AuthModal from '../components/AuthModal'
import GitHubImportModal from '../components/GitHubImportModal'
import FileExplorer from '../components/FileExplorer'
import ChatPanel from '../components/ChatPanel'
import { reviewCode } from '../api/reviewApi'
import { parseReviewResponse, ReviewValidationError } from '../lib/schemas'
import { useToast } from '../lib/toastContext'
import { configureMonaco } from '../lib/monacoSetup'

configureMonaco()

const LANGUAGES = [
  { value: 'python', label: 'Python', monacoLang: 'python', ext: ['.py'] },
  { value: 'javascript', label: 'JavaScript', monacoLang: 'javascript', ext: ['.js', '.jsx', '.mjs'] },
  { value: 'typescript', label: 'TypeScript', monacoLang: 'typescript', ext: ['.ts', '.tsx'] },
  { value: 'java', label: 'Java', monacoLang: 'java', ext: ['.java'] },
]

const MAX_UPLOAD_FILES = 200
const MAX_UPLOAD_BYTES = 2_000_000
const SOURCE_EXTENSIONS = ['.py', '.js', '.ts', '.tsx', '.jsx', '.mjs', '.java', '.go', '.rs', '.cpp', '.c', '.h', '.hpp', '.cs', '.rb', '.php', '.swift', '.kt', '.md', '.txt', '.json', '.yaml', '.yml', '.toml', '.sh', '.css', '.html']
const SENSITIVE_PATH = /(^|\/)(?:\.env(?:\.|$)|id_rsa(?:\.pub)?$|credentials(?:\.json)?$|secrets?\.(?:json|ya?ml)$|[^/]+\.(?:pem|key|p12|pfx)$)/i

type UploadEntry = { name: string; content: string }

function normalizeUploadPath(path: string): string | null {
  const normalized = path.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!normalized || normalized.split('/').includes('..')) return null
  if (/(^|\/)(?:node_modules|\.git|dist|build|coverage)(\/|$)/i.test(normalized)) return null
  if (SENSITIVE_PATH.test(normalized)) return null
  if (!SOURCE_EXTENSIONS.some((ext) => normalized.toLowerCase().endsWith(ext))) return null
  return normalized
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength
}

function getLangFromExt(filename: string) {
  const lower = filename.toLowerCase()
  return LANGUAGES.find(l => l.ext.some(e => lower.endsWith(e))) || LANGUAGES[0]
}

export default function AppPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const {
    code, language, review, isLoading, fixedCode, showComparison, error,
    showHistory, user, files, customInstructions,
    setCode, setLanguage, setReview, setLoading, setShowComparison, setError, reset,
    toggleHistory, addToHistory, setHighlightLine, setUser, setFiles, setCustomInstructions, setFixedCode
  } = useReviewStore()

  const [isDragging, setIsDragging] = useState(false)
  const [decorations, setDecorations] = useState<string[]>([])
  
  const [isAuthOpen, setIsAuthOpen] = useState(false)
  const [isGithubOpen, setIsGithubOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'analysis' | 'chat'>('analysis')
  const [showSettings, setShowSettings] = useState(false)

  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<typeof Monaco | null>(null)

  const monacoLang = LANGUAGES.find(l => l.value === language)?.monacoLang || 'python'

  // Supabase Auth Listener
  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => setUser(session?.user || null))
      .catch((err) => console.warn('supabase.getSession failed', err))
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
    })
    return () => subscription.unsubscribe()
  }, [setUser])

  // In-flight review controller so effect cleanup / re-clicks abort stale requests
  const reviewControllerRef = useRef<AbortController | null>(null)
  useEffect(() => {
    return () => reviewControllerRef.current?.abort()
  }, [])

  const handleEditorMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor
    monacoRef.current = monacoInstance
  }

  const acceptUploads = (incoming: UploadEntry[]) => {
    const merged = new Map(files.map((file) => [file.name, file]))
    let totalBytes = files.reduce((total, file) => total + byteLength(file.content), 0)
    let skipped = 0

    for (const file of incoming) {
      const previous = merged.get(file.name)
      const nextTotal = totalBytes - (previous ? byteLength(previous.content) : 0) + byteLength(file.content)
      if ((!previous && merged.size >= MAX_UPLOAD_FILES) || nextTotal > MAX_UPLOAD_BYTES) {
        skipped += 1
        continue
      }
      merged.set(file.name, file)
      totalBytes = nextTotal
    }

    const accepted = incoming.filter((file) => merged.get(file.name) === file)
    if (accepted.length === 0) {
      setError('No supported source files were imported. Secret, generated, binary, or oversized files are skipped.')
      return
    }

    setFiles([...merged.values()])
    setCode(accepted[0].content)
    setLanguage(getLangFromExt(accepted[0].name).value)
    reset()
    if (skipped > 0) {
      toast({ variant: 'warning', title: 'Some files were skipped', message: `${skipped} files exceeded the safe upload limits.` })
    }
  }

  // Highlight line
  const handleIssueClick = useCallback((lineNumber: number) => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco) return

    setHighlightLine(lineNumber)
    const newDecorations = editor.deltaDecorations(decorations, [
      {
        range: new monaco.Range(lineNumber, 1, lineNumber, 1),
        options: {
          isWholeLine: true,
          className: 'monaco-highlighted-line',
          overviewRuler: { color: '#ef4444', position: monaco.editor.OverviewRulerLane.Full },
        },
      },
    ])
    setDecorations(newDecorations)
    editor.revealLineInCenter(lineNumber, monaco.editor.ScrollType.Smooth)
    editor.setPosition({ lineNumber, column: 1 })
    editor.focus()
  }, [decorations, setHighlightLine])

  const handleReview = useCallback(async () => {
    if (!code.trim() || isLoading) return
    setLoading(true)
    setError(null)
    reset()

    if (editorRef.current) {
      editorRef.current.deltaDecorations(decorations, [])
      setDecorations([])
    }
    setActiveTab('analysis')

    // Abort any in-flight review before starting a new one
    reviewControllerRef.current?.abort()
    const controller = new AbortController()
    reviewControllerRef.current = controller

    try {
      const raw = await reviewCode(
        {
          code,
          language,
          files,
          custom_instructions: customInstructions,
        },
        controller.signal,
      )
      const result = parseReviewResponse(raw)

      setReview(result)
      addToHistory({
        id: crypto.randomUUID(),
        language,
        score: result.overall_score,
        summary: result.summary,
        timestamp: Date.now(),
        code,
        review: result,
      })
      toast({
        variant: 'success',
        title: 'Review complete',
        message: `Overall score: ${result.overall_score}/10 · ${result.issues.length} issues found`,
      })
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      if (err instanceof ReviewValidationError) {
        setError('Backend returned an unexpected response shape. Please retry.')
        toast({ variant: 'error', title: 'Invalid response', message: 'The backend returned a malformed review.' })
      } else {
        const msg = err instanceof Error ? err.message : 'An unknown error occurred'
        setError(msg)
        toast({ variant: 'error', title: 'Review failed', message: msg })
      }
    } finally {
      if (reviewControllerRef.current === controller) reviewControllerRef.current = null
      setLoading(false)
    }
  }, [code, language, files, customInstructions, isLoading, decorations, setLoading, setError, setReview, reset, addToHistory, toast])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        handleReview()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleReview])

  // Drag and drop for MULTIPLE files
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true) }
  const handleDragLeave = () => setIsDragging(false)
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    
    if (e.dataTransfer.items) {
      const uploadedFiles: typeof files = []
      for (let i = 0; i < e.dataTransfer.items.length; i++) {
        if (e.dataTransfer.items[i].kind === 'file') {
          const file = e.dataTransfer.items[i].getAsFile()
          if (file && file.size <= MAX_UPLOAD_BYTES) {
            const name = normalizeUploadPath(file.webkitRelativePath || file.name)
            if (!name) continue
            const content = await file.text()
            uploadedFiles.push({ name, content })
          }
        }
      }
      if (uploadedFiles.length > 0) {
        acceptUploads(uploadedFiles)
      }
    }
  }

  const [showUploadMenu, setShowUploadMenu] = useState(false)
  const [showSuiteMenu, setShowSuiteMenu] = useState(false)

  const handleZipUpload = async (file: File) => {
    try {
      const zip = await JSZip.loadAsync(file)
      const uploadedFiles: typeof files = []
      for (const [name, zipEntry] of Object.entries(zip.files)) {
        const safeName = normalizeUploadPath(name)
        if (!zipEntry.dir && safeName) {
          const content = await zipEntry.async('string')
          if (byteLength(content) <= MAX_UPLOAD_BYTES) uploadedFiles.push({ name: safeName, content })
        }
      }
      if (uploadedFiles.length > 0) {
        acceptUploads(uploadedFiles)
      }
    } catch {
      setError('Failed to read zip file.')
    }
  }

  const handleFolderUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files
    if (!fileList) return
    const uploadedFiles: typeof files = []
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i]
      try {
        if (file.size > MAX_UPLOAD_BYTES) continue
        const name = normalizeUploadPath(file.webkitRelativePath || file.name)
        if (!name) continue
        const content = await file.text()
        uploadedFiles.push({ name, content })
      } catch { /* skip binary files */ }
    }
    if (uploadedFiles.length > 0) {
      acceptUploads(uploadedFiles)
    }
    e.target.value = ''
    setShowUploadMenu(false)
  }

  const bgClass = 'bg-[#020008]'
  const panelBorderClass = 'border-white/8'
  const panelHeaderClass = 'bg-[#0a0818] border-white/8'
  const textMuted = 'text-gray-400'

  return (
    <div className={`h-screen flex flex-col overflow-hidden ${bgClass} w-full`}>
      <HistorySidebar />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      <GitHubImportModal isOpen={isGithubOpen} onClose={() => setIsGithubOpen(false)} />

      {/* ══════════ TOP BAR ══════════ */}
      <div className="navbar-glass flex-shrink-0 px-3 md:px-4 py-2 md:py-3 flex items-center gap-2 md:gap-3 z-40 border-b border-white/8 overflow-x-auto">
        <button onClick={() => navigate('/')} className="p-1.5 md:p-2 rounded-lg transition-colors hover:bg-white/5 text-gray-400 hover:text-white">
          <ArrowLeft size={16} />
        </button>

        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow shadow-indigo-500/30">
            <Code2 size={13} className="text-white" />
          </div>
          <span className="font-black text-sm hidden sm:block text-white">
            CodeSpectra <span className="gradient-text text-xs">AI</span>
          </span>
        </div>

        <div className="h-4 w-px mx-1 hidden sm:block bg-white/10" />

        <div className="relative flex-shrink-0">
          <select value={language} onChange={e => setLanguage(e.target.value)} className="appearance-none pl-2 pr-6 py-1 text-xs font-semibold rounded-lg border cursor-pointer focus:outline-none bg-white/5 border-white/10 text-gray-200 hover:bg-white/8 transition-colors">
            {LANGUAGES.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
          <ChevronDown size={10} className="absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500" />
        </div>

        <button onClick={() => setIsGithubOpen(true)} className="text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-gray-400 hover:text-white hover:bg-white/5">
          <GitBranch size={12} /> <span className="hidden sm:inline">Import</span>
        </button>

        {/* Upload Menu */}
        <div className="relative flex-shrink-0">
          <button onClick={() => setShowUploadMenu(!showUploadMenu)} className="text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-gray-400 hover:text-white hover:bg-white/5">
            <Upload size={12} /> <span className="hidden sm:inline">Upload</span> <ChevronDown size={10} />
          </button>
          <AnimatePresence>
            {showUploadMenu && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95 }}
                className="absolute top-full left-0 mt-1 glass-strong rounded-xl border border-white/10 overflow-hidden z-50 min-w-[160px]"
              >
                <label className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-gray-300 hover:bg-white/5 cursor-pointer transition-colors">
                  <FolderOpen size={13} className="text-indigo-400" />
                  Upload Folder
                  <input type="file" className="hidden" multiple onChange={handleFolderUpload}
                    // @ts-expect-error webkitdirectory is non-standard
                    webkitdirectory="true" directory="true"
                  />
                </label>
                <label className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-gray-300 hover:bg-white/5 cursor-pointer transition-colors">
                  <FileArchive size={13} className="text-violet-400" />
                  Upload ZIP
                  <input type="file" className="hidden" accept=".zip" onChange={e => { const f = e.target.files?.[0]; if (f) handleZipUpload(f); setShowUploadMenu(false); e.target.value = '' }} />
                </label>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Platform Suite Dropdown */}
        <div className="relative flex-shrink-0">
          <button onClick={() => setShowSuiteMenu(!showSuiteMenu)} className="text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-indigo-300 hover:text-white bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20">
            <LayoutGrid size={12} className="text-indigo-400" /> <span className="hidden sm:inline">Platform Suite</span> <ChevronDown size={10} />
          </button>
          <AnimatePresence>
            {showSuiteMenu && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95 }}
                className="absolute top-full left-0 mt-1 glass-strong rounded-2xl border border-white/15 overflow-hidden z-50 w-72 shadow-2xl p-2 bg-[#0d0a1f]/95 backdrop-blur-xl"
              >
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-400">Intelligence & Bug Engine</div>
                <button onClick={() => { navigate('/bug-intelligence'); setShowSuiteMenu(false) }} className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-indigo-500/15 hover:text-white flex items-center justify-between transition-colors">
                  <span>Bug Intelligence Hub</span>
                  <span className="text-[10px] text-indigo-400 font-mono">/bug-intel</span>
                </button>
                <button onClick={() => { navigate('/auto-remediation'); setShowSuiteMenu(false) }} className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-indigo-500/15 hover:text-white flex items-center justify-between transition-colors">
                  <span>Auto-Remediation Engine</span>
                  <span className="text-[10px] text-emerald-400 font-mono">/remediation</span>
                </button>
                <button onClick={() => { navigate('/architecture'); setShowSuiteMenu(false) }} className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-indigo-500/15 hover:text-white flex items-center justify-between transition-colors">
                  <span>Architecture & Modules</span>
                  <span className="text-[10px] text-purple-400 font-mono">/architecture</span>
                </button>

                <div className="my-1 border-t border-white/10" />
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-400">Operations & Trends</div>
                <button onClick={() => { navigate('/trend-analysis'); setShowSuiteMenu(false) }} className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-amber-500/15 hover:text-white flex items-center justify-between transition-colors">
                  <span>Trend Analysis</span>
                  <span className="text-[10px] text-amber-400 font-mono">/trends</span>
                </button>
                <button onClick={() => { navigate('/team-aggregation'); setShowSuiteMenu(false) }} className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-amber-500/15 hover:text-white flex items-center justify-between transition-colors">
                  <span>Team Risk Aggregation</span>
                  <span className="text-[10px] text-blue-400 font-mono">/teams</span>
                </button>
                <button onClick={() => { navigate('/executive-v2'); setShowSuiteMenu(false) }} className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-amber-500/15 hover:text-white flex items-center justify-between transition-colors">
                  <span>Executive Engineering Center</span>
                  <span className="text-[10px] text-emerald-400 font-mono">/executive</span>
                </button>

                <div className="my-1 border-t border-white/10" />
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-400">Security & Knowledge</div>
                <button onClick={() => { navigate('/security-center'); setShowSuiteMenu(false) }} className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-rose-500/15 hover:text-white flex items-center justify-between transition-colors">
                  <span>Security Command Center</span>
                  <span className="text-[10px] text-rose-400 font-mono">/security</span>
                </button>
                <button onClick={() => { navigate('/knowledge-graph'); setShowSuiteMenu(false) }} className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-rose-500/15 hover:text-white flex items-center justify-between transition-colors">
                  <span>Knowledge Graph</span>
                  <span className="text-[10px] text-cyan-400 font-mono">/graph</span>
                </button>
                <button onClick={() => { navigate('/repo-search'); setShowSuiteMenu(false) }} className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-gray-200 hover:bg-rose-500/15 hover:text-white flex items-center justify-between transition-colors">
                  <span>Semantic Code Search</span>
                  <span className="text-[10px] text-violet-400 font-mono">/search</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="ml-auto flex items-center gap-1.5 md:gap-2 flex-shrink-0">
          {user ? (
            <button onClick={() => supabase.auth.signOut()} title="Sign Out" className="p-1.5 rounded-lg transition-colors text-emerald-400 hover:bg-white/5">
              <LogOut size={14} />
            </button>
          ) : (
            <button onClick={() => setIsAuthOpen(true)} className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors border border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10">
              <LogIn size={12} /> <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          <button onClick={toggleHistory} className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all ${showHistory ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'text-gray-400 hover:bg-white/5'}`}>
            <History size={12} /> <span className="hidden sm:inline">History</span>
          </button>

          {review && <ExportButtons />}

          {fixedCode && (
            <button onClick={() => setShowComparison(!showComparison)} className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all ${showComparison ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25' : 'border border-white/10 text-gray-400 hover:bg-white/5'}`}>
              <Columns size={12} /> <span className="hidden sm:inline">Compare</span>
            </button>
          )}

          <button onClick={handleReview} disabled={isLoading || !code.trim()} className="btn-primary flex items-center gap-1.5 text-xs py-1.5 px-3.5">
            {isLoading ? <><RefreshCw size={12} className="animate-spin" />Analyzing...</> : <><Play size={12} />Review</>}
          </button>
        </div>
      </div>

      {/* ══════════ MAIN LAYOUT ══════════ */}
      <div className="flex-1 flex overflow-hidden w-full">
        
        {/* Left Sidebar: Multi-file Explorer */}
        <div className="hidden md:block w-48 flex-shrink-0 border-r flex flex-col border-white/8 bg-[#0a0818]">
          <FileExplorer />
        </div>

        {/* Center: Editor area */}
        <div 
          className={`flex-1 flex flex-col relative border-r ${panelBorderClass}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <AnimatePresence>
            {isDragging && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-indigo-500/8 backdrop-blur-sm z-50 flex items-center justify-center border-2 border-dashed border-indigo-500/60 m-4 rounded-2xl">
                <div className="text-center">
                  <Upload size={32} className="text-indigo-400 mx-auto mb-2" />
                  <p className="text-indigo-300 font-bold">Drop files to review</p>
                  <p className="text-gray-500 text-xs mt-1">or use Upload menu for ZIP / folder</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className={`px-4 py-2 border-b ${panelHeaderClass} flex items-center justify-between`}>
             <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-gray-400">
                  {showComparison ? 'Diff View: Original vs Fixed' : 'Source Code'}
                </span>
             </div>
             {!showComparison && (
               <button onClick={() => { setCode(''); setFiles([]); reset() }} className="text-xs text-gray-600 hover:text-red-400 transition-colors">
                 Clear All
               </button>
             )}
          </div>

          <div className="flex-1">
            {showComparison && fixedCode ? (
              <DiffEditor height="100%" language={monacoLang} original={code} modified={fixedCode} theme="vs-dark"
                options={{ readOnly: true, minimap: { enabled: false }, fontFamily: '"JetBrains Mono", monospace', fontSize: 13, renderSideBySide: true, ignoreTrimWhitespace: false }}
              />
            ) : (
              <Editor height="100%" language={monacoLang} value={code} onChange={(val) => setCode(val || '')} theme="vs-dark" onMount={handleEditorMount}
                options={{ fontSize: 13, fontFamily: '"JetBrains Mono", monospace', minimap: { enabled: false }, automaticLayout: true, padding: { top: 16 } }}
              />
            )}
          </div>
          
          {showComparison && fixedCode && (
            <div className="absolute bottom-6 right-6 z-10">
              <button 
                onClick={() => { setCode(fixedCode); setShowComparison(false); setFixedCode(null) }}
                className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all hover:scale-105"
              >
                Accept Fixes
              </button>
            </div>
          )}
        </div>

        {/* Right Sidebar: AI Panel */}
        <div className="w-full md:w-[400px] flex-shrink-0 flex flex-col overflow-hidden bg-[#0a0818]">
          <div className={`flex border-b ${panelBorderClass}`}>
            <button 
              onClick={() => setActiveTab('analysis')}
              className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${activeTab === 'analysis' ? 'border-b-2 border-indigo-500 text-indigo-400' : textMuted}`}
            >
              <ListTodo size={13} /> Analysis
            </button>
            <button 
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${activeTab === 'chat' ? 'border-b-2 border-indigo-500 text-indigo-400' : textMuted}`}
            >
              <MessageSquare size={13} /> Chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto relative">
            {activeTab === 'analysis' ? (
              <div className="p-4 space-y-5">
                
                <div className="rounded-xl border border-white/8 bg-white/3 overflow-hidden">
                  <button 
                    onClick={() => setShowSettings(!showSettings)}
                    className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-gray-500 hover:text-gray-300 transition-colors"
                  >
                    <div className="flex items-center gap-2"><Settings size={12}/> Custom Review Rules</div>
                    <ChevronDown size={13} className={`transform transition-transform ${showSettings ? 'rotate-180' : ''}`} />
                  </button>
                  <AnimatePresence>
                    {showSettings && (
                      <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                        <div className="p-4 pt-0 border-t border-white/5">
                          <textarea
                            value={customInstructions}
                            onChange={(e) => setCustomInstructions(e.target.value)}
                            placeholder="e.g. Focus strictly on performance. Ignore style."
                            className="w-full text-xs p-3 rounded-lg focus:outline-none resize-none h-20 bg-black/30 text-gray-300 border border-white/8 focus:border-indigo-500/50 placeholder-gray-600"
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {error && (
                  <div className="rounded-xl p-4 flex gap-3 bg-red-950/30 border border-red-900/30 text-red-400">
                    <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
                    <p className="text-sm">{error}</p>
                  </div>
                )}

                {isLoading && <LoadingSkeleton />}

                {!isLoading && !review && !error && (
                  <div className="text-center py-20 px-6">
                    <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto mb-4">
                      <Play size={22} className="text-indigo-400" />
                    </div>
                    <p className="font-bold text-gray-300 mb-2">Ready to Review</p>
                    <p className="text-xs text-gray-600 leading-relaxed">
                      Write code, upload files/ZIP/folder, or import from GitHub. Press Ctrl+Enter to analyze.
                    </p>
                  </div>
                )}

                {review && !isLoading && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
                    <div className="glass-card rounded-2xl p-4">
                      <p className="text-xs font-semibold uppercase mb-2 text-gray-500">Summary</p>
                      <p className="text-sm text-gray-300">{review.summary}</p>
                    </div>
                    <ScoreCards scores={review.scores} overallScore={review.overall_score} />
                    <IssuesList onIssueClick={handleIssueClick} />
                  </motion.div>
                )}
              </div>
            ) : (
              <ChatPanel />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
