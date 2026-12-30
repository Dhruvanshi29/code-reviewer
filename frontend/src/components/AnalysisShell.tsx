import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowLeft, FlaskConical, FolderOpen } from 'lucide-react'
import EmptyState from './EmptyState'
import { API_ERROR_EVENT } from '../api/reviewApi'
import { SAMPLE_PROJECT } from '../lib/sampleProject'
import { useReviewStore } from '../store/reviewStore'

interface Props {
  children: ReactNode
  /** The page shows illustrative data because the app has no real source for it. */
  sample?: string
  /** The page needs project files before it can say anything true. */
  needsFiles?: boolean
}

/** Frame for the dashboards: navigation, a no-project state, and visible errors. */
export default function AnalysisShell({ children, sample, needsFiles = false }: Props) {
  const files = useReviewStore((s) => s.files)
  const setFiles = useReviewStore((s) => s.setFiles)
  const openFile = useReviewStore((s) => s.openFile)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const onError = (e: Event) => setError((e as CustomEvent<string>).detail)
    window.addEventListener(API_ERROR_EVENT, onError)
    return () => window.removeEventListener(API_ERROR_EVENT, onError)
  }, [])

  const loadSample = () => {
    setFiles(SAMPLE_PROJECT)
    openFile(SAMPLE_PROJECT[0].name)
  }

  return (
    <div className="min-h-screen bg-neutral-950">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5 text-xs text-neutral-300 md:px-8">
        <Link to="/app" className="flex items-center gap-1.5 rounded-md py-1 font-medium hover:text-white">
          <ArrowLeft size={14} aria-hidden="true" /> Editor
        </Link>
        {files.length > 0 && <span>{files.length} {files.length === 1 ? 'file' : 'files'} loaded</span>}
      </div>

      {sample && (
        <p className="flex items-start gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 md:px-8">
          <FlaskConical size={14} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span><strong>Sample data.</strong> {sample}</span>
        </p>
      )}

      {error && (
        <div role="alert" className="flex items-center gap-3 border-b border-red-500/20 bg-red-500/10 px-4 py-2.5 text-xs text-red-200 md:px-8">
          <AlertCircle size={14} className="flex-shrink-0" aria-hidden="true" />
          <span className="flex-1">{error}</span>
          <button
            onClick={() => { setError(null); setAttempt((n) => n + 1) }}
            className="rounded-md border border-red-400/30 px-2.5 py-1 font-semibold hover:bg-red-500/20"
          >
            Try again
          </button>
        </div>
      )}

      {needsFiles && files.length === 0 ? (
        <div className="mx-auto max-w-xl px-4 py-16 md:py-24">
          <EmptyState
            icon={<FolderOpen aria-hidden="true" className="h-6 w-6" />}
            title="No project loaded"
            description="This page analyzes your own files. Import a GitHub repository, folder or ZIP in the editor, or try the sample project."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Link to="/app" className="btn-primary px-4 py-2 text-sm">Import a project</Link>
                <button onClick={loadSample} className="btn-secondary px-4 py-2 text-sm">Use sample project</button>
              </div>
            }
          />
        </div>
      ) : (
        <div key={attempt}>{children}</div>
      )}
    </div>
  )
}

/** Loading line that goes away when a request fails; the shell shows the error. */
export function AnalysisLoading({ label }: { label: string }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const onError = () => setFailed(true)
    window.addEventListener(API_ERROR_EVENT, onError)
    return () => window.removeEventListener(API_ERROR_EVENT, onError)
  }, [])
  if (failed) return null
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-20 text-sm text-neutral-400">
      <span className="h-3 w-3 animate-pulse rounded-full bg-indigo-400" aria-hidden="true" />
      {label}
    </div>
  )
}
