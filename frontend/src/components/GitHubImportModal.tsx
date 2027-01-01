import { useRef, useState } from 'react'
import { useReviewStore } from '../store/reviewStore'
import { importFromGitHub } from '../lib/githubImport'
import { mergeFiles } from '../lib/sourceFiles'
import { useToast } from '../lib/toastContext'
import Dialog from './Dialog'

interface Props {
  isOpen: boolean
  onClose: () => void
}

export default function GitHubImportModal({ isOpen, onClose }: Props) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  /** Null while idle. Total is 0 until GitHub has listed the files. */
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const controller = useRef<AbortController | null>(null)
  const { files, setFiles, openFile } = useReviewStore()
  const { toast } = useToast()

  if (!isOpen) return null

  const close = () => {
    controller.current?.abort()
    setError(null)
    onClose()
  }

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault()
    const current = new AbortController()
    controller.current = current
    setProgress({ done: 0, total: 0 })
    setError(null)
    try {
      const { files: imported, omitted } = await importFromGitHub(url, {
        signal: current.signal,
        onProgress: (done, total) => setProgress({ done, total }),
      })
      const { files: merged, accepted, skipped } = mergeFiles(files, imported)
      if (!accepted.length) throw new Error('These files are over the 2 MB project limit. Try a link to one folder.')
      setFiles(merged)
      openFile(accepted[0].name)
      const left = omitted + skipped
      toast({
        variant: left ? 'warning' : 'success',
        title: `Imported ${accepted.length} ${accepted.length === 1 ? 'file' : 'files'}`,
        message: left ? `${left} more were left out to stay within the import limit.` : 'Ready to review.',
      })
      onClose()
      setUrl('')
    } catch (err: unknown) {
      if (!current.signal.aborted) setError(err instanceof Error ? err.message : 'GitHub did not respond. Try again.')
    } finally {
      setProgress(null)
    }
  }

  return (
    <Dialog title="Import from GitHub" onClose={close}>
      <form onSubmit={handleImport}>
        <label htmlFor="github-url" className="block text-sm font-medium text-neutral-200">Repository or file link</label>
        <input
          id="github-url"
          data-autofocus
          type="text"
          inputMode="url"
          autoComplete="off"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          aria-describedby="github-url-hint"
          className="field mt-1.5"
          placeholder="https://github.com/user/repo"
        />
        <p id="github-url-hint" className="mt-2 text-sm text-neutral-400">Public repositories only, up to 80 source files.</p>

        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
        {progress && (
          <div className="mt-4">
            <p role="status" className="text-sm text-neutral-200">
              {progress.total ? `Downloaded ${progress.done} of ${progress.total} files` : 'Finding source files'}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden="true">
              <div className="h-full bg-primary-400 transition-[width]" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 4}%` }} />
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={close} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={progress !== null || !url.trim()} className="btn-primary">{progress ? 'Importing' : 'Import'}</button>
        </div>
      </form>
    </Dialog>
  )
}
