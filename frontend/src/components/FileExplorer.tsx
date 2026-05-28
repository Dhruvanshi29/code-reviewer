import { useReviewStore } from '../store/reviewStore'
import { FileCode, Trash2 } from 'lucide-react'

export default function FileExplorer() {
  const { files, setFiles, code, setCode, setLanguage, darkMode } = useReviewStore()

  const handleRemove = (e: React.MouseEvent, index: number) => {
    e.stopPropagation()
    const newFiles = [...files]
    const removed = newFiles.splice(index, 1)[0]
    setFiles(newFiles)
    if (code === removed.content && newFiles.length > 0) {
      setCode(newFiles[0].content)
    } else if (newFiles.length === 0) {
      setCode('')
    }
  }

  const handleSelect = (file: { name: string, content: string }) => {
    setCode(file.content)
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (ext === 'py') setLanguage('python')
    else if (['js', 'jsx', 'mjs'].includes(ext || '')) setLanguage('javascript')
    else if (['ts', 'tsx'].includes(ext || '')) setLanguage('typescript')
    else if (ext === 'java') setLanguage('java')
  }

  // File explorer only shows if there are multiple files
  if (files.length <= 1) return null

  return (
    <div className={`w-48 flex-shrink-0 border-r flex flex-col ${darkMode ? 'border-gray-800 bg-[#0c0c16]' : 'border-gray-200 bg-gray-50'}`}>
      <div className={`px-3 py-3 border-b text-xs font-semibold ${darkMode ? 'border-gray-800 text-gray-400' : 'border-gray-200 text-gray-500'}`}>
        Project Files ({files.length})
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {files.map((file, idx) => {
          const isActive = code === file.content
          return (
            <div
              key={idx}
              onClick={() => handleSelect(file)}
              className={`group flex items-center justify-between px-3 py-1.5 cursor-pointer transition-colors ${
                isActive
                  ? (darkMode ? 'bg-primary-900/30 text-primary-400 border-l-2 border-primary-500' : 'bg-primary-50 text-primary-600 border-l-2 border-primary-500')
                  : (darkMode ? 'text-gray-400 hover:bg-gray-800 border-l-2 border-transparent' : 'text-gray-600 hover:bg-gray-200 border-l-2 border-transparent')
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <FileCode size={14} className="flex-shrink-0" />
                <span className="text-sm truncate">{file.name}</span>
              </div>
              <button
                onClick={(e) => handleRemove(e, idx)}
                className={`opacity-0 group-hover:opacity-100 p-1 rounded-md transition-all ${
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
