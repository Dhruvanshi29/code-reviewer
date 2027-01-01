import { Link } from 'react-router-dom'

/** A proofreader's caret: the mark for "change something here". */
export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" aria-label="CodeSpectra home" className="tap flex flex-shrink-0 items-center gap-2 rounded-lg px-1 font-bold text-white">
      <svg viewBox="0 0 24 24" className="h-6 w-6 text-primary-400" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 8h18" className="text-neutral-500" stroke="currentColor" />
        <path d="M6 20l6-9 6 9" />
      </svg>
      <span className={compact ? 'hidden sm:inline' : ''}>CodeSpectra</span>
    </Link>
  )
}
