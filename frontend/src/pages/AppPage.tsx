import { useEffect, useCallback, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import Editor, { DiffEditor, type OnMount } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import {
  Code2, Play, RefreshCw, ArrowLeft, Columns,
  ChevronDown, AlertCircle, History,
  Sun, Moon, Upload, LogIn, LogOut, MessageSquare, ListTodo, Settings, GitBranch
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
import { API_BASE_URL } from '../api/reviewApi'

const LANGUAGES = [
  { value: 'python', label: 'Python', monacoLang: 'python', ext: ['.py'] },
  { value: 'javascript', label: 'JavaScript', monacoLang: 'javascript', ext: ['.js', '.jsx', '.mjs'] },
  { value: 'typescript', label: 'TypeScript', monacoLang: 'typescript', ext: ['.ts', '.tsx'] },
  { value: 'java', label: 'Java', monacoLang: 'java', ext: ['.java'] },
]

function getLangFromExt(filename: string) {
  const lower = filename.toLowerCase()
  return LANGUAGES.find(l => l.ext.some(e => lower.endsWith(e))) || LANGUAGES[0]
}

export default function AppPage() {
  const navigate = useNavigate()
  const {
    code, language, review, isLoading, fixedCode, showComparison, error,
    darkMode, showHistory, user, files, customInstructions,
    setCode, setLanguage, setReview, setLoading, setShowComparison, setError, reset,
    toggleDarkMode, toggleHistory, addToHistory, setHighlightLine, setUser, setFiles, setCustomInstructions, setFixedCode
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
  const editorTheme = 'vs-dark' // Keep it always dark for sleek UI

  // Supabase Auth Listener
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
    })
    return () => subscription.unsubscribe()
  }, [setUser])

  const handleEditorMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor
    monacoRef.current = monacoInstance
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

    try {
      const response = await fetch(`${API_BASE_URL}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          language,
          files,
          custom_instructions: customInstructions
        })
      })

      if (!response.ok) throw new Error('Review failed. Is the backend running?')
      const result = await response.json()
      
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred')
    } finally {
      setLoading(false)
    }
  }, [code, language, files, customInstructions, isLoading, decorations, setLoading, setError, setReview, reset, addToHistory])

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
          if (file) {
            const content = await file.text()
            uploadedFiles.push({ name: file.name, content })
          }
        }
      }
      if (uploadedFiles.length > 0) {
        setFiles([...files, ...uploadedFiles])
        setCode(uploadedFiles[0].content)
        setLanguage(getLangFromExt(uploadedFiles[0].name).value)
        reset()
      }
    }
  }

  const bgClass = darkMode ? 'bg-[#080812]' : 'bg-[#fafafe]'
  const panelBorderClass = darkMode ? 'border-gray-800' : 'border-gray-200'
  const panelHeaderClass = darkMode ? 'bg-[#0c0c16] border-gray-800' : 'bg-white border-gray-100'
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-500'

  return (
    <div className={`h-screen flex flex-col overflow-hidden ${bgClass} w-full`}>
      <HistorySidebar />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      <GitHubImportModal isOpen={isGithubOpen} onClose={() => setIsGithubOpen(false)} />

      {/* ══════════ TOP BAR ══════════ */}
      <div className="navbar-glass flex-shrink-0 px-3 md:px-4 py-2 md:py-3 flex items-center gap-2 md:gap-3 z-40 border-b border-gray-800 overflow-x-auto">
        <button onClick={() => navigate('/')} className={`p-1.5 md:p-2 rounded-lg transition-colors ${darkMode ? 'hover:bg-gray-800 text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}>
          <ArrowLeft size={14} md:size={16} />
        </button>

        <div className="flex items-center gap-1.5 md:gap-2 flex-shrink-0">
          <div className="w-5 h-5 md:w-7 md:h-7 rounded-lg bg-gradient-to-br from-primary-500 to-violet-500 flex items-center justify-center shadow">
            <Code2 size={12} md:size={14} className="text-white" />
          </div>
          <span className={`font-black text-xs md:text-sm hidden sm:block ${darkMode ? 'text-white' : 'text-gray-800'}`}>
            CodeSpectra <span className="text-primary-400 text-[10px] md:text-xs">AI</span>
          </span>
        </div>

        <div className={`h-4 w-px mx-1 hidden sm:block ${darkMode ? 'bg-gray-700' : 'bg-gray-200'}`} />

        <div className="relative flex-shrink-0">
          <select value={language} onChange={e => setLanguage(e.target.value)} className={`appearance-none pl-2 pr-6 py-1 text-xs md:text-sm font-semibold rounded-lg border cursor-pointer focus:outline-none ${darkMode ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-white border-gray-200 text-gray-700'}`}>
            {LANGUAGES.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
          <ChevronDown size={10} md:size={12} className={`absolute right-1.5 md:right-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${textMuted}`} />
        </div>

        <button onClick={() => setIsGithubOpen(true)} className={`text-xs md:text-sm font-medium px-2 md:px-2.5 py-1 md:py-1.5 rounded-lg transition-colors flex items-center gap-1 md:gap-1.5 ${darkMode ? 'text-gray-400 hover:text-white hover:bg-gray-800' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}>
          <GitBranch size={11} md:size={13} /> <span className="hidden sm:inline">Import</span>
        </button>

        <div className="ml-auto flex items-center gap-1.5 md:gap-2 flex-shrink-0">
          {/* Auth Button */}
          {user ? (
            <button onClick={() => supabase.auth.signOut()} title="Sign Out" className={`p-1.5 md:p-2 rounded-lg transition-colors ${darkMode ? 'text-emerald-400 hover:bg-gray-800' : 'text-emerald-600 hover:bg-gray-100'}`}>
              <LogOut size={13} md:size={15} />
            </button>
          ) : (
            <button onClick={() => setIsAuthOpen(true)} className={`flex items-center gap-1 md:gap-1.5 text-xs md:text-sm font-semibold px-2 md:px-3 py-1 md:py-1.5 rounded-lg transition-colors border ${darkMode ? 'border-primary-500/30 text-primary-400 hover:bg-primary-500/10' : 'border-primary-200 text-primary-600 hover:bg-primary-50'}`}>
              <LogIn size={11} md:size={13} /> <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          <button onClick={toggleHistory} className={`flex items-center gap-1 md:gap-1.5 text-xs md:text-sm font-semibold px-2 md:px-3 py-1 md:py-1.5 rounded-lg transition-all ${showHistory ? 'bg-primary-100 text-primary-600' : darkMode ? 'text-gray-400 hover:bg-gray-800' : 'text-gray-600 hover:bg-gray-50'}`}>
            <History size={11} md:size={13} /> <span className="hidden sm:inline">History</span>
          </button>

          <button onClick={toggleDarkMode} className={`p-1.5 md:p-2 rounded-lg transition-all ${darkMode ? 'text-yellow-400 hover:bg-gray-800' : 'text-gray-500 hover:bg-gray-100'}`}>
            {darkMode ? <Sun size={13} md:size={15} /> : <Moon size={13} md:size={15} />}
          </button>

          {review && <ExportButtons />}

          {fixedCode && (
            <button onClick={() => setShowComparison(!showComparison)} className={`flex items-center gap-1 md:gap-1.5 text-xs md:text-sm font-semibold px-2 md:px-3 py-1 md:py-2 rounded-lg transition-all ${showComparison ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : darkMode ? 'border border-gray-700 text-gray-400 hover:bg-gray-800' : 'border border-gray-200 text-gray-600'}`}>
              <Columns size={11} md:size={13} /> <span className="hidden sm:inline">Compare</span>
            </button>
          )}

          <button onClick={handleReview} disabled={isLoading || !code.trim()} className="btn-primary flex items-center gap-1 md:gap-2 text-xs md:text-sm py-1.5 md:py-2 px-3 md:px-4">
            {isLoading ? <><RefreshCw size={12} md:size={14} className="animate-spin" />Analyzing...</> : <><Play size={12} md:size={14} />Review</>}
          </button>
        </div>
      </div>

      {/* ══════════ MAIN LAYOUT ══════════ */}
      <div className="flex-1 flex overflow-hidden w-full">
        
        {/* Left Sidebar: Multi-file Explorer */}
        <div className={`hidden md:block w-48 flex-shrink-0 border-r flex flex-col ${darkMode ? 'border-gray-800 bg-[#0c0c16]' : 'border-gray-200 bg-gray-50'}`}>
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
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-primary-500/10 backdrop-blur-sm z-50 flex items-center justify-center border-2 border-dashed border-primary-500 m-4 rounded-2xl">
                <div className="text-center">
                  <Upload size={32} className="text-primary-400 mx-auto mb-2" />
                  <p className="text-primary-400 font-bold">Drop files or folder to review</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className={`px-4 py-2 border-b ${panelHeaderClass} flex items-center justify-between`}>
             <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                  {showComparison ? 'Diff View: Original vs Fixed' : 'Source Code'}
                </span>
             </div>
             {!showComparison && (
               <button onClick={() => { setCode(''); setFiles([]); reset() }} className={`text-xs ${textMuted} hover:text-red-400 transition-colors`}>
                 Clear All
               </button>
             )}
          </div>

          <div className="flex-1">
            {showComparison && fixedCode ? (
              <DiffEditor
                height="100%"
                language={monacoLang}
                original={code}
                modified={fixedCode}
                theme={editorTheme}
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  fontFamily: '"Fira Code", monospace',
                  fontSize: 13,
                  renderSideBySide: true, // Key feature: Side-by-side diff
                  ignoreTrimWhitespace: false,
                }}
              />
            ) : (
              <Editor
                height="100%"
                language={monacoLang}
                value={code}
                onChange={(val) => setCode(val || '')}
                theme={editorTheme}
                onMount={handleEditorMount}
                options={{
                  fontSize: 13,
                  fontFamily: '"Fira Code", monospace',
                  minimap: { enabled: false },
                  automaticLayout: true,
                  padding: { top: 16 },
                }}
              />
            )}
          </div>
          
          {/* Apply button overlay when in diff mode */}
          {showComparison && fixedCode && (
            <div className="absolute bottom-6 right-6 z-10">
              <button 
                onClick={() => { setCode(fixedCode); setShowComparison(false); setFixedCode(null) }}
                className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-transform hover:scale-105"
              >
                Accept Fixes
              </button>
            </div>
          )}
        </div>

        {/* Right Sidebar: AI Panel (Tabs: Analysis | Chat) */}
        <div className={`w-full md:w-[400px] flex-shrink-0 flex flex-col overflow-hidden ${darkMode ? 'bg-[#0c0c16]' : 'bg-gray-50'}`}>
          <div className={`flex border-b ${panelBorderClass}`}>
            <button 
              onClick={() => setActiveTab('analysis')}
              className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${activeTab === 'analysis' ? 'border-b-2 border-primary-500 text-primary-500' : textMuted}`}
            >
              <ListTodo size={14} /> Analysis
            </button>
            <button 
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-3 text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${activeTab === 'chat' ? 'border-b-2 border-primary-500 text-primary-500' : textMuted}`}
            >
              <MessageSquare size={14} /> Chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto relative">
            {activeTab === 'analysis' ? (
              <div className="p-4 space-y-6">
                
                {/* Custom Rules Settings */}
                <div className={`rounded-xl border ${darkMode ? 'bg-gray-900/50 border-gray-800' : 'bg-white border-gray-200'} overflow-hidden`}>
                  <button 
                    onClick={() => setShowSettings(!showSettings)}
                    className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-gray-400 hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-2"><Settings size={13}/> Custom Review Rules</div>
                    <ChevronDown size={14} className={`transform transition-transform ${showSettings ? 'rotate-180' : ''}`} />
                  </button>
                  <AnimatePresence>
                    {showSettings && (
                      <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                        <div className="p-4 pt-0 border-t border-gray-800">
                          <textarea
                            value={customInstructions}
                            onChange={(e) => setCustomInstructions(e.target.value)}
                            placeholder="e.g. Focus strictly on performance. Ignore style."
                            className={`w-full text-xs p-3 rounded-lg focus:outline-none resize-none h-20 ${darkMode ? 'bg-black text-gray-300 border border-gray-800 focus:border-primary-500' : 'bg-gray-50 border border-gray-200 focus:border-primary-400'}`}
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {error && (
                  <div className={`rounded-xl p-4 flex gap-3 ${darkMode ? 'bg-red-950/30 border border-red-900/40 text-red-400' : 'bg-red-50 text-red-600'}`}>
                    <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                    <p className="text-sm">{error}</p>
                  </div>
                )}

                {isLoading && <LoadingSkeleton />}

                {!isLoading && !review && !error && (
                  <div className="text-center py-20 px-6">
                    <div className="w-16 h-16 rounded-2xl bg-primary-500/10 flex items-center justify-center mx-auto mb-4">
                      <Play size={24} className="text-primary-500" />
                    </div>
                    <p className="font-bold text-gray-300 mb-2">Ready to Review</p>
                    <p className="text-xs text-gray-500 leading-relaxed">
                      Write code, upload files, or import from GitHub. Then press Ctrl+Enter to begin the analysis.
                    </p>
                  </div>
                )}

                {review && !isLoading && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                    <div className={`glass-card rounded-2xl p-4 border ${darkMode ? 'border-gray-700/30' : 'border-gray-100'}`}>
                      <p className={`text-xs font-semibold uppercase mb-2 ${textMuted}`}>Summary</p>
                      <p className={`text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>{review.summary}</p>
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
