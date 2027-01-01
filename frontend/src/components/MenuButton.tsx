import { useCallback, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { useDismiss } from '../hooks/useDismiss'

export const menuItem = 'tap flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-base text-neutral-200 hover:bg-neutral-700 focus-within:bg-neutral-700 md:text-sm'

interface Props {
  label: string
  icon: ReactNode
  align?: 'left' | 'right'
  /** Show the label on small screens too. */
  showLabel?: boolean
  children: (close: () => void) => ReactNode
}

export default function MenuButton({ label, icon, align = 'left', showLabel = false, children }: Props) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const ref = useDismiss<HTMLDivElement>(open, close)
  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button onClick={() => setOpen(!open)} aria-label={label} aria-expanded={open} className="btn-tool">
        {icon} <span className={showLabel ? '' : 'hidden lg:inline'}>{label}</span> <ChevronDown size={14} className="hidden sm:block" aria-hidden="true" />
      </button>
      {open && (
        <div className={`absolute top-full z-50 mt-1 w-60 rounded-xl border border-neutral-700 bg-neutral-800 p-1.5 shadow-lg shadow-black/40 ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {children(close)}
        </div>
      )}
    </div>
  )
}
