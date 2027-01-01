import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { useFocusTrap } from '../hooks/useFocusTrap'

interface Props {
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
}

/** Centered modal. Render it only while it is open. */
export default function Dialog({ title, description, onClose, children }: Props) {
  const ref = useFocusTrap<HTMLDivElement>(true, onClose)
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div ref={ref} className="relative max-h-full w-full max-w-md overflow-y-auto rounded-xl border border-neutral-700 bg-neutral-900 p-6 shadow-lg shadow-black/40">
        <div className="flex items-start justify-between gap-3">
          <h2 id="dialog-title" className="text-xl font-bold text-white">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="btn-tool -mr-2 -mt-1.5"><X size={20} aria-hidden="true" /></button>
        </div>
        {description && <p className="mt-1 text-sm text-neutral-300">{description}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </div>
  )
}
