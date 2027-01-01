import { X } from 'lucide-react'
import { useReviewStore } from '../store/reviewStore'
import { useToast } from '../lib/toastContext'

export default function FileExplorer() {
  const { files, activeFile, setFiles, setCode, openFile, workspace, restoreWorkspace } = useReviewStore()
  const { toast } = useToast()

  const remove = (name: string) => {
    const before = workspace()
    const rest = files.filter((f) => f.name !== name)
    setFiles(rest)
    if (name === activeFile) {
      if (rest.length) openFile(rest[0].name)
      else setCode('')
    }
    toast({ message: `${name.slice(name.lastIndexOf('/') + 1)} removed.`, action: { label: 'Undo', run: () => restoreWorkspace(before) } })
  }

  return (
    <nav aria-label="Project files" className="flex max-h-40 w-full flex-col border-b border-neutral-800 bg-neutral-900 md:h-full md:max-h-none md:w-56 md:border-b-0 md:border-r">
      <h2 className="px-3 pb-1 pt-3 text-sm font-semibold tracking-normal text-neutral-300">{files.length} files</h2>
      <ul className="flex-1 overflow-y-auto p-1.5">
        {files.map(({ name }) => {
          const slash = name.lastIndexOf('/')
          const isActive = name === activeFile
          return (
            <li key={name} className={`flex items-center rounded-lg ${isActive ? 'bg-primary-900' : 'hover:bg-neutral-800'}`}>
              <button
                onClick={() => openFile(name)}
                title={name}
                aria-current={isActive ? 'true' : undefined}
                className={`min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left text-sm ${isActive ? 'font-semibold text-primary-200' : 'text-neutral-200'}`}
              >
                <span className="block truncate">{name.slice(slash + 1)}</span>
                {slash > 0 && <span className="block truncate text-xs font-normal text-neutral-400">{name.slice(0, slash)}</span>}
              </button>
              <button onClick={() => remove(name)} aria-label={`Remove ${name}`} title="Remove" className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-700 hover:text-white">
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
