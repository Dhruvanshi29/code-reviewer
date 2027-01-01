import { createContext, useContext } from 'react'

export type ToastVariant = 'success' | 'error' | 'info' | 'warning'

export interface Toast {
  id: string
  title?: string
  message: string
  variant: ToastVariant
  durationMs: number
  /** One follow-up, usually Undo. */
  action?: { label: string; run: () => void }
}

export interface ToastContextValue {
  toast: (input: Partial<Toast> & { message: string }) => string
  dismiss: (id: string) => void
  clear: () => void
}

export const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    return {
      toast: () => '',
      dismiss: () => undefined,
      clear: () => undefined,
    }
  }
  return ctx
}
