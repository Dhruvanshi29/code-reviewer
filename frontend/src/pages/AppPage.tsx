import { useEffect, useCallback, useState, useRef } from 'react'
import axios from 'axios'
import Editor, { DiffEditor, type OnMount } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import JSZip from 'jszip'
import { AlertCircle, FileArchive, FileCode, FilePlus2, FolderOpen, GitBranch, History, Info, LogIn, LogOut, Play, Plus, Upload } from 'lucide-react'

import { useReviewStore } from '../store/reviewStore'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import ScoreCards from '../components/ScoreCards'
import IssuesList from '../components/IssuesList'
import ExportMenu from '../components/ExportMenu'
import ReviewProgress from '../components/ReviewProgress'
import HistorySidebar from '../components/HistorySidebar'
import AuthModal from '../components/AuthModal'
import GitHubImportModal from '../components/GitHubImportModal'
import FileExplorer from '../components/FileExplorer'
import ChatPanel from '../components/ChatPanel'
import BackendStatus from '../components/BackendStatus'
import Logo from '../components/Logo'
import MenuButton, { menuItem } from '../components/MenuButton'
import { NavMenu } from '../components/SiteNav'
import { reviewCode } from '../api/reviewApi'
import { getErrorMessage } from '../lib/errors'
import { AUTO_LANGUAGE, LANGUAGES, guessMonaco, monacoLanguage } from '../lib/languages'
import { MAX_UPLOAD_BYTES, byteLength, mergeFiles, normalizeUploadPath } from '../lib/sourceFiles'
import { parseReviewResponse, ReviewValidationError } from '../lib/schemas'
import { useToast } from '../lib/toastContext'
import { configureMonaco } from '../lib/monacoSetup'

configureMonaco()

type UploadEntry = { name: string; content: string }

// Monaco's own shortcut for letting Tab leave the editor.
const EXIT_KEYS = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Ctrl+Shift+M' : 'Ctrl+M'

export default function AppPage() {
  const { toast } = useToast()
  const {
    code, language, review, isLoading, fixedCode, error,
    user, files, activeFile, customInstructions, pendingLine,
    setCode, setLanguage, setReview, setLoading, setError, reset, acceptFix, discardFix, clearPendingLine,
    toggleHistory, addToHistory, setHighlightLine, setUser, setFiles, openFile, setCustomInstructions, workspace, restoreWorkspace
  } = useReviewStore()

  const [isDragging, setIsDragging] = useState(false)
  const decorations = useRef<string[]>([])
  const [editorReady, setEditorReady] = useState(false)

  const [isAuthOpen, setIsAuthOpen] = useState(false)
  // Other pages link to /app?import to open the import window.
  const [isGithubOpen, setIsGithubOpen] = useState(() => window.location.search === '?import')
  const closeGithub = () => {
    setIsGithubOpen(false)
    window.history.replaceState(window.history.state, '', '/app')
  }
  const [activeTab, setActiveTab] = useState<'analysis' | 'chat'>('analysis')
  // Phones show one panel at a time.
  const [mobileView, setMobileView] = useState<'code' | 'results'>('code')

  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<typeof Monaco | null>(null)

  const monacoLang = language !== AUTO_LANGUAGE ? monacoLanguage(language) : review ? monacoLanguage(review.language) : guessMonaco(code)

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
    decorations.current = []
    setEditorReady(true)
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

  const showLine = useCallback((requestedLine: number) => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco) return
    const lineNumber = Math.min(requestedLine, editor.getModel()?.getLineCount() ?? requestedLine)
    setMobileView('code')
    setHighlightLine(lineNumber)
    decorations.current = editor.deltaDecorations(decorations.current, [
      {
        range: new monaco.Range(lineNumber, 1, lineNumber, 1),
        options: {
          isWholeLine: true,
          className: 'monaco-highlighted-line',
          overviewRuler: { color: '#8CB8FF', position: monaco.editor.OverviewRulerLane.Full },
        },
      },
    ])
    editor.revealLineInCenter(lineNumber)
    editor.setPosition({ lineNumber, column: 1 })
    editor.focus()
  }, [setHighlightLine])

  // A finding on another page asked for this line.
  useEffect(() => {
    if (!editorReady || pendingLine === null) return
    showLine(pendingLine)
    clearPendingLine()
  }, [editorReady, pendingLine, showLine, clearPendingLine])

  const handleReview = useCallback(async () => {
    if (!code.trim() || isLoading) return
    const previous = review
    setLoading(true)
    reset()
    decorations.current = editorRef.current?.deltaDecorations(decorations.current, []) ?? []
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
          : `Score ${result.overall_score} out of 10, ${result.issues.length} ${result.issues.length === 1 ? 'issue' : 'issues'} found.`,
      })
    } catch (err: unknown) {
      if (previous) setReview(previous)
      if (axios.isCancel(err)) return
      if (err instanceof ReviewValidationError) {
        setError('The review came back incomplete. Run it again.')
      } else {
        setError(getErrorMessage(err))
      }
    } finally {
      if (reviewControllerRef.current === controller) reviewControllerRef.current = null
      setLoading(false)
    }
  }, [code, language, files, activeFile, customInstructions, isLoading, review, setLoading, setError, setReview, reset, addToHistory, toast])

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

  const clearAll = () => {
    const before = workspace()
    setFiles([])
    setCode('')
    reset()
    toast({ message: 'Editor cleared.', action: { label: 'Undo', run: () => restoreWorkspace(before) } })
  }

  const accept = () => {
    const before = workspace()
    acceptFix()
    toast({ variant: 'success', message: 'Fix applied. Line numbers may have moved.', action: { label: 'Undo', run: () => restoreWorkspace(before) } })
  }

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
      setError('That ZIP file could not be read. Check that it opens on your computer, then try again.')
      setMobileView('results')
    }
  }

  const handleFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
  }

  const reviewButton = (className: string) => (
    <button onClick={handleReview} disabled={isLoading || !code.trim()} className={`btn-primary ${className}`}>
      <Play size={16} aria-hidden="true" /> {isLoading ? 'Reviewing' : 'Review'}
    </button>
  )

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden">
      <HistorySidebar />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      <GitHubImportModal isOpen={isGithubOpen} onClose={closeGithub} />

      <header className="relative z-40 flex flex-shrink-0 items-center gap-1 border-b border-neutral-800 bg-neutral-900 px-2 py-1.5 md:gap-2 md:px-3">
        <NavMenu />
        <Logo compact />

        <MenuButton showLabel label="Add code" icon={<Plus size={18} aria-hidden="true" />}>
          {(close) => (
            <>
              <button onClick={() => { close(); setIsGithubOpen(true) }} className={menuItem}><GitBranch size={16} aria-hidden="true" /> Import from GitHub</button>
              <label className={menuItem}>
                <FilePlus2 size={16} aria-hidden="true" /> Upload files
                <input type="file" className="sr-only" multiple onChange={(e) => { void handleFilesUpload(e); close() }} />
              </label>
              <label className={`${menuItem} hidden md:flex`}>
                <FolderOpen size={16} aria-hidden="true" /> Upload a folder
                <input type="file" className="sr-only" multiple onChange={(e) => { void handleFilesUpload(e); close() }}
                  // @ts-expect-error webkitdirectory is non-standard
                  webkitdirectory="true" directory="true"
                />
              </label>
              <label className={menuItem}>
                <FileArchive size={16} aria-hidden="true" /> Upload a ZIP
                <input type="file" className="sr-only" accept=".zip" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleZipUpload(f); e.target.value = ''; close() }} />
              </label>
            </>
          )}
        </MenuButton>

        <div className="ml-auto flex flex-shrink-0 items-center gap-1 md:gap-2">
          <BackendStatus />
          {!isSupabaseConfigured ? null : user ? (
            <button onClick={() => supabase.auth.signOut()} aria-label="Sign out" title="Sign out" className="btn-tool"><LogOut size={18} aria-hidden="true" /></button>
          ) : (
            <button onClick={() => setIsAuthOpen(true)} aria-label="Sign in" className="btn-tool"><LogIn size={18} aria-hidden="true" /> <span className="hidden lg:inline">Sign in</span></button>
          )}
          <button onClick={toggleHistory} aria-label="History" className="btn-tool"><History size={18} aria-hidden="true" /> <span className="hidden lg:inline">History</span></button>
          {review && <ExportMenu />}
          {reviewButton('hidden md:inline-flex')}
        </div>
      </header>

      <div className="flex border-b border-neutral-800 bg-neutral-900 md:hidden" role="tablist" aria-label="Panel">
        {([['code', 'Code'], ['results', 'Results']] as const).map(([view, label]) => (
          <button
            key={view}
            role="tab"
            aria-selected={mobileView === view}
            onClick={() => setMobileView(view)}
            className={`flex-1 border-b-2 text-base font-semibold ${mobileView === view ? 'border-primary-400 text-primary-300' : 'border-transparent text-neutral-400'}`}
          >
            {label}{view === 'results' && review ? ` (${review.issues.length})` : ''}
          </button>
        ))}
      </div>

      <main className="flex min-h-0 w-full flex-1 flex-col overflow-hidden md:flex-row">
        {files.length > 1 && (
          <div className={`${mobileView === 'code' ? 'block' : 'hidden'} flex-shrink-0 md:block`}>
            <FileExplorer />
          </div>
        )}

        <div
          className={`${mobileView === 'code' ? 'flex' : 'hidden'} relative min-h-0 min-w-0 flex-1 flex-col border-neutral-800 md:flex md:border-r`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {isDragging && (
            <div className="pointer-events-none absolute inset-3 z-50 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary-400 bg-neutral-950/90">
              <Upload size={32} className="mb-2 text-primary-400" aria-hidden="true" />
              <p className="font-semibold text-white">Drop files to add them</p>
            </div>
          )}

          <div className="flex items-center gap-2 border-b border-neutral-800 px-3 py-1">
            <FileCode size={16} className="flex-shrink-0 text-neutral-500" aria-hidden="true" />
            <h1 className="min-w-0 truncate text-sm font-semibold tracking-normal text-neutral-300">
              {fixedCode !== null ? 'Your code and the suggested fix' : (activeFile ?? 'Your code')}
            </h1>
            {fixedCode === null && (
              <div className="ml-auto flex flex-shrink-0 items-center gap-1">
                <select aria-label="Language" value={language} onChange={(e) => setLanguage(e.target.value)} className="cursor-pointer rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-sm text-neutral-200">
                  <option value={AUTO_LANGUAGE}>Detect language</option>
                  {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                </select>
                <button onClick={clearAll} disabled={!code && !files.length} className="btn-tool">Clear</button>
              </div>
            )}
          </div>

          <div className="group relative min-h-0 flex-1">
            {/* Tab indents in the editor, so keyboard users need to be told the way out. */}
            <p id="editor-exit" className="pointer-events-none absolute bottom-2 right-5 z-10 hidden rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-200 md:group-focus-within:block">
              Press {EXIT_KEYS}, then Tab, to leave the editor
            </p>
            {fixedCode !== null ? (
              <DiffEditor height="100%" language={monacoLang} original={code} modified={fixedCode} theme="codespectra"
                options={{ readOnly: true, minimap: { enabled: false }, fontFamily: '"JetBrains Mono", monospace', fontSize: 14, renderSideBySide: window.innerWidth >= 1280, ignoreTrimWhitespace: false }}
              />
            ) : (
              <Editor height="100%" language={monacoLang} value={code} onChange={(val) => setCode(val || '')} theme="codespectra" onMount={handleEditorMount}
                options={{ fontSize: 14, fontFamily: '"JetBrains Mono", monospace', minimap: { enabled: false }, automaticLayout: true, padding: { top: 12 }, ariaLabel: `Your code. Press ${EXIT_KEYS}, then Tab, to leave the editor` }}
              />
            )}
          </div>

          {fixedCode !== null && (
            <div className="flex flex-shrink-0 gap-3 border-t border-neutral-800 bg-neutral-900 p-3 md:justify-end">
              <button onClick={discardFix} className="btn-secondary flex-1 md:flex-none">Discard fix</button>
              <button onClick={accept} className="btn-primary flex-1 md:flex-none">Accept fix</button>
            </div>
          )}
        </div>

        <div className={`${mobileView === 'results' ? 'flex' : 'hidden'} min-h-0 w-full flex-1 flex-col overflow-hidden md:flex md:w-[420px] md:flex-none`}>
          <div className="flex border-b border-neutral-800" role="tablist" aria-label="Results">
            {([['analysis', 'Review'], ['chat', 'Chat']] as const).map(([tab, label]) => (
              <button
                key={tab}
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 border-b-2 py-2.5 text-base font-semibold md:text-sm ${activeTab === tab ? 'border-primary-400 text-primary-300' : 'border-transparent text-neutral-400 hover:text-white'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {activeTab === 'chat' ? <ChatPanel /> : (
              <div className="space-y-6 p-4">
                {error && (
                  <div role="alert" className="flex gap-3 rounded-xl border border-red-900 bg-red-950 p-4 text-red-200">
                    <AlertCircle size={18} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
                    <p className="text-sm">{error}</p>
                  </div>
                )}

                {isLoading && <ReviewProgress onCancel={() => reviewControllerRef.current?.abort()} />}

                {!isLoading && !review && (
                  <div>
                    <h2 className="text-lg font-bold text-white">Ready when you are</h2>
                    <p className="mt-1 text-neutral-300 md:text-sm">
                      {files.length > 1 ? 'Open the file you want checked from the list, then press Review' : 'Paste code over the sample, or use Add code to bring in files. Then press Review'}<span className="hidden md:inline"> or Ctrl+Enter</span>.
                    </p>
                  </div>
                )}

                {review && !isLoading && (
                  <>
                    {review.engine && review.engine !== 'ai' && (
                      <p className="flex gap-2 rounded-xl border border-amber-900 bg-amber-950 p-3 text-sm text-amber-200">
                        <Info size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
                        {review.engine === 'static'
                          ? 'Basic checks only. The AI model is unavailable right now, so run the review again later for a full result.'
                          : 'Demo mode. This is a sample result, not a review of your code.'}
                      </p>
                    )}
                    {/* A handful of pattern checks cannot justify a quality score. */}
                    {review.engine !== 'static' && <ScoreCards scores={review.scores} overallScore={review.overall_score} />}
                    <p className="text-neutral-200 md:text-sm">{review.summary}</p>
                    <IssuesList onIssueClick={showLine} onFixReady={() => setMobileView('code')} />
                  </>
                )}

                {!isLoading && (
                  <details className="border-t border-neutral-800 pt-4">
                    <summary className="tap cursor-pointer py-1 text-sm font-semibold text-neutral-300 hover:text-white">More options</summary>
                    <label htmlFor="review-rules" className="mt-3 block text-sm font-medium text-neutral-300">Rules for the reviewer</label>
                    <textarea
                      id="review-rules"
                      value={customInstructions}
                      onChange={(e) => setCustomInstructions(e.target.value)}
                      placeholder="Focus on performance. Ignore style."
                      className="field mt-1.5 h-24 resize-none"
                    />
                  </details>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Phones: the main action stays under the thumb. */}
      {fixedCode === null && !(mobileView === 'results' && activeTab === 'chat') && (
        <div className="flex-shrink-0 border-t border-neutral-800 bg-neutral-900 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
          {reviewButton('w-full py-3')}
        </div>
      )}
    </div>
  )
}
