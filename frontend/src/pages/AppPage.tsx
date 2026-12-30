import { useEffect, useCallback, useState, useRef } from 'react'
import axios from 'axios'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import Editor, { DiffEditor, type OnMount } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import JSZip from 'jszip'
import {
  Code2, Play, RefreshCw, ArrowLeft, Columns,
  ChevronDown, AlertCircle, History, FileCode, Info,
  Upload, LogIn, LogOut, MessageSquare, ListTodo, Settings, GitBranch, FolderOpen, FileArchive
} from 'lucide-react'

import { useReviewStore } from '../store/reviewStore'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import ScoreCards from '../components/ScoreCards'
import IssuesList from '../components/IssuesList'
import ExportButtons from '../components/ExportButtons'
import LoadingSkeleton from '../components/LoadingSkeleton'
import HistorySidebar from '../components/HistorySidebar'
import AuthModal from '../components/AuthModal'
import GitHubImportModal from '../components/GitHubImportModal'
import FileExplorer from '../components/FileExplorer'
import ChatPanel from '../components/ChatPanel'
import BackendStatus from '../components/BackendStatus'
import SuiteMenu from '../components/SuiteMenu'
import { reviewCode } from '../api/reviewApi'
import { useDismiss } from '../hooks/useDismiss'
import { getErrorMessage } from '../lib/errors'
import { AUTO_LANGUAGE, LANGUAGES, monacoLanguage } from '../lib/languages'
import { MAX_UPLOAD_BYTES, byteLength, mergeFiles, normalizeUploadPath } from '../lib/sourceFiles'
import { parseReviewResponse, ReviewValidationError } from '../lib/schemas'
import { useToast } from '../lib/toastContext'
import { configureMonaco } from '../lib/monacoSetup'

configureMonaco()

type UploadEntry = { name: string; content: string }

export default function AppPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const {
    code, language, review, isLoading, fixedCode, showComparison, error,
    showHistory, user, files, activeFile, customInstructions,
    setCode, setLanguage, setReview, setLoading, setShowComparison, setError, reset,
    toggleHistory, addToHistory, setHighlightLine, setUser, setFiles, openFile, setCustomInstructions, setFixedCode
  } = useReviewStore()

  const [isDragging, setIsDragging] = useState(false)
  const [decorations, setDecorations] = useState<string[]>([])
  
  const [isAuthOpen, setIsAuthOpen] = useState(false)
  const [isGithubOpen, setIsGithubOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'analysis' | 'chat'>('analysis')
  const [showSettings, setShowSettings] = useState(false)
  // Phones show one panel at a time.
  const [mobileView, setMobileView] = useState<'code' | 'results'>('code')

  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<typeof Monaco | null>(null)

  const monacoLang = monacoLanguage(language === AUTO_LANGUAGE && review ? review.language : language)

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
    const { files: merged, accepted, skipped } = mergeFiles(files, incoming)
    if (accepted.length === 0) {
      setError('No supported source files were imported. Secret, generated, binary, or oversized files are skipped.')
      setMobileView('results')
      return
    }
    setFiles(merged)
    openFile(accepted[0].name)
    if (skipped > 0) {
      toast({ variant: 'warning', title: 'Some files were skipped', message: `${skipped} files exceeded the safe upload limits.` })
    }
  }

  // Highlight line
  const handleIssueClick = useCallback((requestedLine: number) => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco) return
    const lineNumber = Math.min(requestedLine, editor.getModel()?.getLineCount() ?? requestedLine)
    setMobileView('code')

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
    setMobileView('results')

    // Abort any in-flight review before starting a new one
    reviewControllerRef.current?.abort()
    const controller = new AbortController()
    reviewControllerRef.current = controller

    try {
      const raw = await reviewCode(
        {
          code,
          language,
          // The open file is already sent as `code`.
          files: files.filter((f) => f.name !== activeFile),
          custom_instructions: customInstructions,
        },
        controller.signal,
      )
      const result = parseReviewResponse(raw)

      setReview(result)
      if (result.engine !== 'static') addToHistory({
        id: crypto.randomUUID(),
        language,
        score: result.overall_score,
        summary: result.summary,
        timestamp: Date.now(),
        code,
        review: result,
      })
      toast({
        variant: result.engine === 'static' ? 'warning' : 'success',
        title: result.engine === 'static' ? 'Basic checks only' : 'Review complete',
        message: result.engine === 'static'
          ? 'The AI model is unavailable right now, so only pattern checks ran.'
          : `Overall score: ${result.overall_score}/10 · ${result.issues.length} issues found`,
      })
    } catch (err: unknown) {
      if (axios.isCancel(err)) return
      if (err instanceof ReviewValidationError) {
        setError('Backend returned an unexpected response shape. Please retry.')
        toast({ variant: 'error', title: 'Invalid response', message: 'The backend returned a malformed review.' })
      } else {
        const msg = getErrorMessage(err)
        setError(msg)
        toast({ variant: 'error', title: 'Review failed', message: msg })
      }
    } finally {
      if (reviewControllerRef.current === controller) reviewControllerRef.current = null
      setLoading(false)
    }
  }, [code, language, files, activeFile, customInstructions, isLoading, decorations, setLoading, setError, setReview, reset, addToHistory, toast])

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
      acceptUploads(uploadedFiles)
    }
  }

  const [showUploadMenu, setShowUploadMenu] = useState(false)
  const closeUploadMenu = useCallback(() => setShowUploadMenu(false), [])
  const uploadMenuRef = useDismiss<HTMLDivElement>(showUploadMenu, closeUploadMenu)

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
      acceptUploads(uploadedFiles)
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
    acceptUploads(uploadedFiles)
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
      <div className="navbar-glass flex-shrink-0 px-3 md:px-4 py-2 md:py-3 relative flex flex-wrap items-center gap-2 md:gap-3 z-40 border-b border-white/8">
        <button onClick={() => navigate('/')} aria-label="Home" className="p-1.5 md:p-2 rounded-lg transition-colors hover:bg-white/5 text-gray-400 hover:text-white">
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
          <select aria-label="Language" value={language} onChange={e => setLanguage(e.target.value)} className="appearance-none pl-2 pr-6 py-1 text-xs font-semibold rounded-lg border cursor-pointer focus:outline-none bg-white/5 border-white/10 text-gray-200 hover:bg-white/8 transition-colors">
            <option value={AUTO_LANGUAGE} className="bg-[#0d0a1f]">Auto-detect</option>
            {LANGUAGES.map(l => <option className="bg-[#0d0a1f]" key={l.value} value={l.value}>{l.label}</option>)}
          </select>
          <ChevronDown size={10} className="absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500" />
        </div>

        <button onClick={() => setIsGithubOpen(true)} aria-label="Import from GitHub" className="text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-gray-400 hover:text-white hover:bg-white/5">
          <GitBranch size={12} /> <span className="hidden sm:inline">Import</span>
        </button>

        {/* Upload Menu */}
        <div ref={uploadMenuRef} className="relative flex-shrink-0">
          <button onClick={() => setShowUploadMenu(!showUploadMenu)} aria-label="Upload" aria-expanded={showUploadMenu} className="text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-gray-400 hover:text-white hover:bg-white/5">
            <Upload size={12} /> <span className="hidden sm:inline">Upload</span> <ChevronDown size={10} />
          </button>
          <AnimatePresence>
            {showUploadMenu && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95 }}
                className="absolute top-full left-0 mt-1 bg-[#0d0a1f] rounded-xl border border-white/15 overflow-hidden z-50 min-w-[160px] shadow-2xl"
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

        <SuiteMenu />

        <div className="ml-auto flex items-center gap-1.5 md:gap-2 flex-shrink-0">
          <BackendStatus />
          {!isSupabaseConfigured ? null : user ? (
            <button onClick={() => supabase.auth.signOut()} title="Sign Out" aria-label="Sign out" className="p-1.5 rounded-lg transition-colors text-emerald-400 hover:bg-white/5">
              <LogOut size={14} />
            </button>
          ) : (
            <button onClick={() => setIsAuthOpen(true)} className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors border border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10">
              <LogIn size={12} /> <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          <button onClick={toggleHistory} aria-label="History" className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all ${showHistory ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'text-gray-400 hover:bg-white/5'}`}>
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
      <div className="flex border-b border-white/8 bg-[#0a0818] md:hidden" role="tablist" aria-label="Panel">
        {([['code', 'Code'], ['results', 'Results']] as const).map(([view, label]) => (
          <button
            key={view}
            role="tab"
            aria-selected={mobileView === view}
            onClick={() => setMobileView(view)}
            className={`flex-1 py-3 text-xs font-semibold transition-colors ${mobileView === view ? 'border-b-2 border-indigo-500 text-indigo-300' : textMuted}`}
          >
            {label}{view === 'results' && review ? ` (${review.issues.length})` : ''}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden w-full">
        {files.length > 1 && (
          <div className={`${mobileView === 'code' ? 'block' : 'hidden'} md:block flex-shrink-0 bg-[#0a0818]`}>
            <FileExplorer />
          </div>
        )}

        {/* Center: Editor area */}
        <div 
          className={`${mobileView === 'code' ? 'flex' : 'hidden'} md:flex flex-1 min-h-0 min-w-0 flex-col relative border-r ${panelBorderClass}`}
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
             <div className="flex min-w-0 items-center gap-2">
                <FileCode size={12} className="flex-shrink-0 text-gray-500" aria-hidden="true" />
                <span className="truncate text-xs font-semibold text-gray-400">
                  {showComparison ? 'Original vs fixed' : (activeFile ?? 'Source code')}
                </span>
             </div>
             {!showComparison && (
               <button onClick={() => { setFiles([]); setCode(''); reset() }} className="flex-shrink-0 text-xs text-gray-400 hover:text-red-400 transition-colors">
                 Clear all
               </button>
             )}
          </div>

          <div className="flex-1 min-h-0">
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
            <div className="absolute bottom-6 right-6 z-10 flex gap-3">
              <button
                onClick={() => { setShowComparison(false); setFixedCode(null) }}
                className="rounded-xl border border-white/15 bg-[#0d0a1f] px-5 py-3 font-semibold text-gray-200 hover:bg-[#1a1535]"
              >
                Discard
              </button>
              <button 
                onClick={() => { setCode(fixedCode); setShowComparison(false); setFixedCode(null) }}
                className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all hover:scale-105"
              >
                Accept fix
              </button>
            </div>
          )}
        </div>

        {/* Right Sidebar: AI Panel */}
        <div className={`${mobileView === 'results' ? 'flex' : 'hidden'} md:flex w-full md:w-[400px] flex-1 md:flex-none min-h-0 flex-col overflow-hidden bg-[#0a0818]`}>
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
                    <p className="text-xs text-gray-400 leading-relaxed">
                      Write code, upload files/ZIP/folder, or import from GitHub. Press Ctrl+Enter to analyze.
                    </p>
                  </div>
                )}

                {review && !isLoading && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
                    {review.engine && review.engine !== 'ai' && (
                      <p className="flex gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-200">
                        <Info size={14} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
                        {review.engine === 'static'
                          ? 'Basic checks only. The AI model is unavailable right now, so run the review again later for a full result.'
                          : 'Demo mode. This is a sample result, not a review of your code.'}
                      </p>
                    )}
                    <div className="glass-card rounded-2xl p-4">
                      <p className="text-xs font-semibold mb-2 text-gray-400">Summary</p>
                      <p className="text-sm text-gray-300">{review.summary}</p>
                    </div>
                    {/* A handful of pattern checks cannot justify a quality score. */}
                    {review.engine !== 'static' && <ScoreCards scores={review.scores} overallScore={review.overall_score} />}
                    <IssuesList onIssueClick={handleIssueClick} onFixReady={() => setMobileView('code')} />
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
