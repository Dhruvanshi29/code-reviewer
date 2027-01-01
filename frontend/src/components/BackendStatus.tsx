import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../api/reviewApi'

type Status = 'connecting' | 'waking' | 'online' | 'demo' | 'offline'

const VIEW: Record<Status, { dot: string; label: string; hint: string }> = {
  connecting: { dot: 'bg-gray-400 animate-pulse', label: 'Connecting', hint: 'Contacting the review server' },
  waking: { dot: 'bg-amber-400 animate-pulse', label: 'Waking server', hint: 'The server sleeps when idle. This can take about a minute.' },
  online: { dot: 'bg-emerald-400', label: 'Online', hint: 'The review server is ready' },
  demo: { dot: 'bg-primary-400', label: 'Demo mode', hint: 'The server is returning sample results, not AI reviews' },
  offline: { dot: 'bg-red-400', label: 'Offline', hint: 'The review server cannot be reached' },
}

/** Pings the server on load, which also wakes it before the first review. */
export default function BackendStatus() {
  const [status, setStatus] = useState<Status>('connecting')

  useEffect(() => {
    const controller = new AbortController()
    const slow = setTimeout(() => setStatus('waking'), 3000)
    let retry: ReturnType<typeof setTimeout>

    const ping = async (attempt: number) => {
      try {
        // No custom headers, so the browser needs no preflight.
        const res = await fetch(`${API_BASE_URL}/`, { signal: controller.signal })
        if (!res.ok) throw new Error(String(res.status))
        const body = (await res.json()) as { mode?: string }
        clearTimeout(slow)
        setStatus(body.mode === 'mock' ? 'demo' : 'online')
      } catch {
        if (controller.signal.aborted) return
        if (attempt >= 8) {
          clearTimeout(slow)
          setStatus('offline')
        }
        retry = setTimeout(() => void ping(attempt + 1), attempt >= 8 ? 30_000 : 8_000)
      }
    }
    void ping(1)
    return () => {
      controller.abort()
      clearTimeout(slow)
      clearTimeout(retry)
    }
  }, [])

  const { dot, label, hint } = VIEW[status]
  return (
    <span role="status" title={hint} className="flex items-center gap-1.5 whitespace-nowrap text-sm text-neutral-400">
      <span className={`w-2 h-2 rounded-full ${dot}`} aria-hidden="true" />
      <span className={status === 'online' ? 'sr-only lg:not-sr-only' : 'sr-only sm:not-sr-only'}>{label}</span>
    </span>
  )
}
