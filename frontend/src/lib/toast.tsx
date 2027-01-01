import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, AlertTriangle, Info, X, XCircle } from 'lucide-react'
import { ToastContext, type Toast, type ToastContextValue, type ToastVariant } from './toastContext'

const VARIANT_STYLES: Record<ToastVariant, { icon: typeof CheckCircle2; color: string }> = {
  success: { icon: CheckCircle2, color: 'text-emerald-400' },
  error: { icon: XCircle, color: 'text-red-400' },
  info: { icon: Info, color: 'text-primary-400' },
  warning: { icon: AlertTriangle, color: 'text-amber-400' },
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
        durationMs: input.durationMs ?? (input.action ? 8000 : 4500),
        action: input.action,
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
        className="pointer-events-none fixed right-4 top-16 z-[9999] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
          {toasts.map((t) => {
            const style = VARIANT_STYLES[t.variant]
            const Icon = style.icon
            return (
              <div
                key={t.id}
                className="toast-in pointer-events-auto flex items-start gap-3 rounded-xl border border-neutral-700 bg-neutral-800 px-4 py-3 text-sm text-white shadow-lg shadow-black/40"
              >
                <Icon aria-hidden="true" className={`mt-0.5 h-5 w-5 shrink-0 ${style.color}`} />
                <div className="min-w-0 flex-1">
                  {t.title && <div className="font-semibold leading-tight">{t.title}</div>}
                  <div className={`${t.title ? 'mt-0.5 text-neutral-300' : ''} break-words`}>{t.message}</div>
                </div>
                {t.action && (
                  <button
                    type="button"
                    onClick={() => { t.action?.run(); dismiss(t.id) }}
                    className="rounded-lg px-2 py-0.5 font-semibold text-primary-300 hover:bg-neutral-700"
                  >
                    {t.action.label}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Dismiss"
                  className="flex items-center justify-center rounded p-1 text-neutral-400 hover:bg-neutral-700 hover:text-white"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            )
          })}
      </div>
    </ToastContext.Provider>
  )
}
