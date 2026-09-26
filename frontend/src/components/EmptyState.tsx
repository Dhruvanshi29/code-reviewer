import type { ReactNode } from 'react'
import { Sparkles } from 'lucide-react'

interface Props {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

/** Consistent empty-state block used across dashboards and panels. */
export default function EmptyState({ icon, title, description, action, className = '' }: Props) {
  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-slate-900/40 px-6 py-12 text-center ${className}`}
    >
      <div className="mb-3 rounded-full bg-emerald-500/10 p-3 text-emerald-300">
        {icon ?? <Sparkles aria-hidden="true" className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-semibold text-slate-100">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-slate-400">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
