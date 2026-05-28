import { motion, AnimatePresence } from 'framer-motion'
import { History, X, Trash2, RotateCcw, Code2, ChevronRight } from 'lucide-react'
import { useReviewStore } from '../store/reviewStore'

const LANG_COLORS: Record<string, string> = {
  python: 'from-blue-500 to-cyan-500',
  javascript: 'from-yellow-400 to-amber-500',
  typescript: 'from-blue-400 to-indigo-500',
  java: 'from-orange-400 to-red-500',
}

function formatTime(ts: number) {
  const diff = Date.now() - ts
  const m = Math.floor(diff / 60000)
  const h = Math.floor(diff / 3600000)
  const d = Math.floor(diff / 86400000)
  if (d > 0) return `${d}d ago`
  if (h > 0) return `${h}h ago`
  if (m > 0) return `${m}m ago`
  return 'just now'
}

function getScoreColor(score: number) {
  if (score >= 8) return 'text-emerald-400'
  if (score >= 6) return 'text-primary-400'
  if (score >= 4) return 'text-amber-400'
  return 'text-red-400'
}

export default function HistorySidebar() {
  const { showHistory, history, toggleHistory, removeFromHistory, clearHistory, restoreFromHistory, darkMode } = useReviewStore()

  return (
    <AnimatePresence>
      {showHistory && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={toggleHistory}
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
          />

          {/* Sidebar */}
          <motion.div
            initial={{ x: -320, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -320, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className={`fixed left-0 top-0 bottom-0 z-50 w-80 flex flex-col shadow-2xl ${
              darkMode
                ? 'bg-[#0d0d25] border-r border-indigo-900/40'
                : 'bg-white/95 border-r border-gray-100'
            }`}
            style={{ backdropFilter: 'blur(20px)' }}
          >
            {/* Header */}
            <div className={`flex items-center justify-between px-5 py-4 border-b ${
              darkMode ? 'border-indigo-900/30' : 'border-gray-100'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-violet-500 flex items-center justify-center">
                  <History size={14} className="text-white" />
                </div>
                <div>
                  <p className={`font-bold text-sm ${darkMode ? 'text-white' : 'text-gray-800'}`}>Review History</p>
                  <p className="text-xs text-gray-400">{history.length} review{history.length !== 1 ? 's' : ''} saved</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {history.length > 0 && (
                  <button
                    id="clear-history-btn"
                    onClick={clearHistory}
                    title="Clear all"
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
                <button
                  id="close-history-btn"
                  onClick={toggleHistory}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Entries */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {history.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-12">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 ${
                    darkMode ? 'bg-indigo-950' : 'bg-gray-50'
                  }`}>
                    <Code2 size={24} className="text-gray-400" />
                  </div>
                  <p className={`font-semibold text-sm mb-1 ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>No history yet</p>
                  <p className="text-xs text-gray-400">Reviews will appear here after you run them</p>
                </div>
              ) : (
                history.map((entry, i) => (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className={`group rounded-xl p-3.5 cursor-pointer border transition-all duration-200 ${
                      darkMode
                        ? 'bg-indigo-950/50 border-indigo-900/30 hover:bg-indigo-900/50 hover:border-indigo-700/40'
                        : 'bg-gray-50 border-gray-100 hover:bg-primary-50 hover:border-primary-100'
                    }`}
                    onClick={() => restoreFromHistory(entry)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full text-white bg-gradient-to-r ${LANG_COLORS[entry.language] || 'from-gray-400 to-gray-500'}`}>
                            {entry.language.charAt(0).toUpperCase() + entry.language.slice(1)}
                          </span>
                          <span className={`text-xs font-bold ${getScoreColor(entry.score)}`}>
                            {entry.score.toFixed(1)}/10
                          </span>
                          <span className="text-xs text-gray-400 ml-auto">{formatTime(entry.timestamp)}</span>
                        </div>
                        <p className={`text-xs leading-relaxed line-clamp-2 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                          {entry.summary}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-gray-100/10">
                      <div className="flex items-center gap-1 text-primary-500 opacity-0 group-hover:opacity-100 transition-opacity">
                        <RotateCcw size={11} />
                        <span className="text-xs font-semibold">Restore</span>
                        <ChevronRight size={11} />
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); removeFromHistory(entry.id) }}
                        className="p-1 rounded text-gray-300 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  </motion.div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className={`px-4 py-3 border-t text-center ${darkMode ? 'border-indigo-900/30' : 'border-gray-100'}`}>
              <p className="text-xs text-gray-400">Stored locally · Up to 10 reviews</p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
