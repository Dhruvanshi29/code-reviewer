import { X } from 'lucide-react'
import { useReviewStore, type HistoryEntry } from '../store/reviewStore'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useToast } from '../lib/toastContext'
import { LANGUAGES } from '../lib/languages'
import { scoreText } from '../lib/score'

function formatTime(ts: number) {
  const minutes = Math.floor((Date.now() - ts) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

const languageLabel = (value: string) => LANGUAGES.find((l) => l.value === value.toLowerCase())?.label ?? value

export default function HistorySidebar() {
  const open = useReviewStore((s) => s.showHistory)
  return open ? <Panel /> : null
}

function Panel() {
  const { history, toggleHistory, removeFromHistory, addToHistory, clearHistory, setHistory, restoreFromHistory, workspace, restoreWorkspace } = useReviewStore()
  const { toast } = useToast()
  const ref = useFocusTrap<HTMLDivElement>(true, toggleHistory)

  const open = (entry: HistoryEntry) => {
    const before = workspace()
    restoreFromHistory(entry)
    toast({ message: 'Past review opened.', action: { label: 'Back to my code', run: () => restoreWorkspace(before) } })
  }

  const remove = (entry: HistoryEntry) => {
    void removeFromHistory(entry.id)
    toast({ message: 'Review removed.', action: { label: 'Undo', run: () => void addToHistory(entry) } })
  }

  const clear = () => {
    const before = history
    clearHistory()
    toast({ message: 'History cleared.', action: { label: 'Undo', run: () => setHistory(before) } })
  }

  return (
    <div className="fixed inset-0 z-[90] flex justify-end" role="dialog" aria-modal="true" aria-labelledby="history-title">
      <div className="absolute inset-0 bg-black/60" onClick={toggleHistory} />
      <div ref={ref} className="relative flex h-full w-full max-w-sm flex-col border-l border-neutral-800 bg-neutral-900">
        <div className="flex items-center justify-between border-b border-neutral-800 py-2 pl-4 pr-2">
          <h2 id="history-title" className="text-lg font-bold text-white">Review history</h2>
          <button onClick={toggleHistory} aria-label="Close" className="btn-tool"><X size={20} aria-hidden="true" /></button>
        </div>

        {history.length === 0 ? (
          <div className="p-6 text-center">
            <p className="font-semibold text-white">No reviews yet</p>
            <p className="mt-1 text-sm text-neutral-400">Each review you run is kept here with its code, so you can come back to it.</p>
          </div>
        ) : (
          <ul className="flex-1 divide-y divide-neutral-800 overflow-y-auto">
            {history.map((entry) => (
              <li key={entry.id} className="flex items-start gap-1 pr-2 hover:bg-neutral-800">
                <button onClick={() => open(entry)} className="min-w-0 flex-1 px-4 py-3 text-left">
                  <span className="flex items-baseline gap-2 text-sm">
                    <span className="font-semibold text-white">{languageLabel(entry.language)}</span>
                    <span className={`font-semibold ${scoreText(entry.score)}`}>{entry.score.toFixed(1)}</span>
                    <span className="ml-auto text-neutral-400">{formatTime(entry.timestamp)}</span>
                  </span>
                  <span className="mt-1 line-clamp-2 text-sm text-neutral-300">{entry.summary}</span>
                </button>
                <button onClick={() => remove(entry)} aria-label={`Remove ${languageLabel(entry.language)} review from ${formatTime(entry.timestamp)}`} title="Remove" className="btn-tool mt-2">
                  <X size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {history.length > 0 && (
          <div className="flex items-center justify-between border-t border-neutral-800 py-2 pl-4 pr-2 text-sm text-neutral-400">
            Keeps your last 20 reviews
            <button onClick={clear} className="btn-tool">Clear history</button>
          </div>
        )}
      </div>
    </div>
  )
}
