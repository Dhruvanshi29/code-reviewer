import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, GitBranch as Github, Loader2 } from 'lucide-react'
import { useReviewStore } from '../store/reviewStore'
import { importFromGitHub } from '../lib/githubImport'
import { mergeFiles } from '../lib/sourceFiles'
import { useToast } from '../lib/toastContext'
import { useFocusTrap } from '../hooks/useFocusTrap'

interface GitHubImportModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function GitHubImportModal({ isOpen, onClose }: GitHubImportModalProps) {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const modalRef = useFocusTrap<HTMLDivElement>(isOpen, onClose)

  const { files, setFiles, openFile } = useReviewStore()
  const { toast } = useToast()

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const { files: imported, omitted } = await importFromGitHub(url)
      const { files: merged, accepted, skipped } = mergeFiles(files, imported)
      if (!accepted.length) throw new Error('These files exceed the 2 MB project limit.')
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
      setError(err instanceof Error ? err.message : "Failed to fetch code from GitHub.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="github-import-title">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-lg bg-[#080812] border border-gray-800 rounded-2xl shadow-2xl overflow-hidden p-6"
          >
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-gray-800 rounded-xl">
                <Github size={24} className="text-white" />
              </div>
              <h2 id="github-import-title" className="text-xl font-bold text-white">Import from GitHub</h2>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-lg mb-4">
                {error}
              </div>
            )}

            <form onSubmit={handleImport} className="space-y-4">
              <div>
                <label htmlFor="github-url" className="block text-sm font-medium text-gray-300 mb-1.5">Repository or file link</label>
                <input
                  id="github-url"
                  type="text"
                  inputMode="url"
                  required
                  value={url}
                  onChange={e => setUrl(e.target.value)}
                  className="w-full bg-gray-900 border border-gray-800 text-white rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary-500 transition-colors"
                  placeholder="https://github.com/user/repo"
                />
                <p className="mt-2 text-xs text-gray-400">Public repositories only. Whole repositories import up to 80 source files.</p>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !url.trim()}
                  className="bg-primary-600 hover:bg-primary-500 text-white font-semibold px-6 py-2 rounded-xl transition-colors flex items-center gap-2 disabled:opacity-70"
                >
                  {loading && <Loader2 size={16} className="animate-spin" />}
                  {loading ? 'Importing…' : 'Import'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
