import { useNavigate } from 'react-router-dom'
import { useReviewStore } from '../store/reviewStore'

/** A file name that opens the file in the editor, at a line when one is known.
 *  Plain text when the name does not match a loaded file. */
export default function FileLink({ file, line, short = false, className = '' }: { file: string; short?: boolean; line?: number | null; className?: string }) {
  const navigate = useNavigate()
  const files = useReviewStore((s) => s.files)
  const openFile = useReviewStore((s) => s.openFile)
  const label = line ? `${file}:${line}` : file
  const text = short ? label.slice(label.lastIndexOf('/') + 1) : label
  const match = files.find((f) => f.name === file) ?? files.find((f) => f.name.endsWith(`/${file}`))
  if (!match) return <span className={`break-all font-mono text-sm ${className}`} title={label}>{text}</span>
  return (
    <button
      onClick={() => { openFile(match.name, line ?? undefined); navigate('/app') }}
      title={`Open ${label} in the editor`}
      className={`break-all text-left font-mono text-sm text-primary-300 underline decoration-primary-700 underline-offset-4 hover:decoration-primary-300 ${className}`}
    >
      {text}
    </button>
  )
}
