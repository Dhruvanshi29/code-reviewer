import { useReviewStore } from '../store/reviewStore'
import { FileCode, Trash2 } from 'lucide-react'

export default function FileExplorer() {
  const { files, activeFile, setFiles, setCode, openFile, darkMode } = useReviewStore()

  const handleRemove = (e: React.MouseEvent, index: number) => {
    e.stopPropagation()
    const newFiles = [...files]
    const removed = newFiles.splice(index, 1)[0]
    setFiles(newFiles)
    if (removed.name !== activeFile) return
    if (newFiles.length > 0) openFile(newFiles[0].name)
    else setCode('')
  }

  // File explorer only shows if there are multiple files
  if (files.length <= 1) return null

  return (
    <div className={`w-full md:w-48 flex-shrink-0 border-r flex flex-col max-h-40 md:max-h-none md:h-full ${darkMode ? 'border-gray-800 bg-[#0c0c16]' : 'border-gray-200 bg-gray-50'}`}>
      <div className={`px-3 py-3 border-b text-xs font-semibold ${darkMode ? 'border-gray-800 text-gray-400' : 'border-gray-200 text-gray-500'}`}>
        Project Files ({files.length})
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {files.map((file, idx) => {
          const isActive = file.name === activeFile
          const slash = file.name.lastIndexOf('/')
          return (
            <div
              key={idx}
              onClick={() => openFile(file.name)}
              onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) openFile(file.name) }}
              role="button"
              tabIndex={0}
              title={file.name}
              aria-current={isActive}
              className={`group flex items-center justify-between px-3 py-1.5 cursor-pointer transition-colors ${
                isActive
                  ? (darkMode ? 'bg-primary-900/30 text-primary-400 border-l-2 border-primary-500' : 'bg-primary-50 text-primary-600 border-l-2 border-primary-500')
                  : (darkMode ? 'text-gray-400 hover:bg-gray-800 border-l-2 border-transparent' : 'text-gray-600 hover:bg-gray-200 border-l-2 border-transparent')
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileCode size={14} className="flex-shrink-0" />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{file.name.slice(slash + 1)}</span>
                  {slash > 0 && <span className="block truncate text-[11px] text-gray-500">{file.name.slice(0, slash)}</span>}
                </span>
              </div>
              <button
                onClick={(e) => handleRemove(e, idx)}
                aria-label={`Remove ${file.name}`}
                className={`opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-md transition-all ${
                  darkMode ? 'hover:bg-red-900/40 hover:text-red-400' : 'hover:bg-red-100 hover:text-red-600'
                }`}
              >
                <Trash2 size={12} />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
