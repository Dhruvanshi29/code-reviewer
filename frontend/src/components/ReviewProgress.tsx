import { useEffect, useState } from 'react'

const TYPICAL_SECONDS = 15

/** Says how long a review has run and how long one usually takes. */
export default function ReviewProgress({ onCancel }: { onCancel: () => void }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const started = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [])
  // Slows as it nears the end, because the server does not report real progress.
  const width = Math.max(6, 92 * (1 - Math.exp(-seconds / (TYPICAL_SECONDS / 2))))

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="font-semibold text-white">Reviewing your code</p>
          <button onClick={onCancel} className="btn-tool">Cancel</button>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-800" aria-hidden="true">
          <div className="h-full rounded-full bg-primary-400 transition-[width] duration-1000 ease-linear" style={{ width: `${width}%` }} />
        </div>
        <p className="mt-2 text-sm text-neutral-400">
          {seconds > TYPICAL_SECONDS * 2
            ? `${seconds} seconds so far. Slower than usual; the server may be waking up.`
            : `${seconds} seconds so far. Most reviews take about ${TYPICAL_SECONDS}.`}
        </p>
      </div>
      <div className="space-y-3" aria-hidden="true">
        <div className="skeleton h-10 w-24" />
        {[1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-4" />)}
        <div className="skeleton mt-6 h-28" />
        <div className="skeleton h-28" />
      </div>
    </div>
  )
}
