import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, Info, X, XCircle } from 'lucide-react'
import { ToastContext, type Toast, type ToastContextValue, type ToastVariant } from './toastContext'

const VARIANT_STYLES: Record<ToastVariant, { icon: typeof CheckCircle2; bg: string; ring: string }> = {
  success: { icon: CheckCircle2, bg: 'bg-emerald-950/85', ring: 'ring-emerald-500/40' },
  error: { icon: XCircle, bg: 'bg-red-950/85', ring: 'ring-red-500/40' },
  info: { icon: Info, bg: 'bg-sky-950/85', ring: 'ring-sky-500/40' },
  warning: { icon: AlertTriangle, bg: 'bg-amber-950/85', ring: 'ring-amber-500/40' },
}

let seq = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const dismiss = useCallback((id: string) => {
    const t = timers.current.get(id)
    if (t) {
      clearTimeout(t)
      timers.current.delete(id)
    }
    setToasts((prev) => prev.filter((entry) => entry.id !== id))
  }, [])

  const toast = useCallback<ToastContextValue['toast']>(
    (input) => {
      const id = input.id ?? `t${++seq}-${Date.now()}`
      const entry: Toast = {
        id,
        title: input.title,
        message: input.message,
        variant: input.variant ?? 'info',
        durationMs: input.durationMs ?? 4500,
      }
      setToasts((prev) => [...prev, entry])
      if (entry.durationMs > 0) {
        const timer = setTimeout(() => dismiss(id), entry.durationMs)
        timers.current.set(id, timer)
      }
      return id
    },
    [dismiss]
  )

  const clear = useCallback(() => {
    for (const t of timers.current.values()) clearTimeout(t)
    timers.current.clear()
    setToasts([])
  }, [])

  useEffect(() => {
    const timerMap = timers.current
    return () => {
      for (const t of timerMap.values()) clearTimeout(t)
      timerMap.clear()
    }
  }, [])

  const value = useMemo(() => ({ toast, dismiss, clear }), [toast, dismiss, clear])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-[9999] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const style = VARIANT_STYLES[t.variant]
            const Icon = style.icon
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 24, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                className={`pointer-events-auto flex items-start gap-3 rounded-xl border border-white/10 px-4 py-3 text-sm text-white shadow-2xl ring-1 backdrop-blur ${style.bg} ${style.ring}`}
              >
                <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
                <div className="min-w-0 flex-1">
                  {t.title && <div className="font-semibold leading-tight">{t.title}</div>}
                  <div className={`${t.title ? 'mt-0.5 text-white/85' : ''} break-words`}>{t.message}</div>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Dismiss"
                  className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
