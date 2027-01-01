import type { ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'
import FileLink from './FileLink'
import MessageText from './MessageText'

/** The building blocks every dashboard is made of. */
export function Page({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-white md:text-3xl">{title}</h1>
        <p className="mt-2 max-w-prose text-neutral-300">{intro}</p>
      </header>
      {children}
    </div>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold text-white">{title}</h2>
      {children}
    </section>
  )
}

interface ResultProps<T> {
  request: { data: T | null; busy: boolean; error: string | null; retry: () => void }
  /** What is being worked on, for example "Mapping dependencies". */
  label: string
  children: (data: T) => ReactNode
}

/** Shows a request's loading, failed or finished state. */
export function Result<T>({ request, label, children }: ResultProps<T>) {
  if (request.error) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-900 bg-red-950 p-4 text-red-200">
        <AlertCircle size={18} className="flex-shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm">{request.error}</p>
        <button onClick={request.retry} className="btn-secondary px-3.5 py-1.5">Try again</button>
      </div>
    )
  }
  if (request.busy) {
    return (
      <div>
        <p role="status" className="text-sm text-neutral-300">{label}. This can take up to a minute.</p>
        <div className="mt-4 space-y-3" aria-hidden="true">
          <div className="skeleton h-20" />
          <div className="skeleton h-20" />
          <div className="skeleton h-20 w-4/5" />
        </div>
      </div>
    )
  }
  return request.data === null ? null : <div className="space-y-8">{children(request.data)}</div>
}

const LEVELS: Record<string, string> = {
  critical: 'badge-critical', severe: 'badge-critical', high: 'badge-high', medium: 'badge-medium', moderate: 'badge-medium', low: 'badge-low', info: 'badge-low',
}

export function Severity({ level }: { level: string }) {
  return <span className={`${LEVELS[level.toLowerCase()] ?? 'badge bg-neutral-800 text-neutral-200'} flex-shrink-0 capitalize`}>{level}</span>
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm text-neutral-400">{children}</p>

export function BulletList({ items, empty }: { items: string[]; empty: string }) {
  if (!items.length) return <Empty>{empty}</Empty>
  return (
    <ul className="max-w-prose list-disc space-y-2 pl-5 text-neutral-200 marker:text-neutral-500">
      {items.map((item, i) => <li key={i} className="break-words"><MessageText text={item} /></li>)}
    </ul>
  )
}

/** File names that open in the editor; anything else in the list stays text. */
export function FileLinks({ files, empty }: { files: string[]; empty: string }) {
  if (!files.length) return <Empty>{empty}</Empty>
  return (
    <ul className="space-y-1.5">
      {files.map((file, i) => <li key={i}><FileLink file={file} /></li>)}
    </ul>
  )
}

export function Columns({ children }: { children: ReactNode }) {
  return <div className="grid gap-8 md:grid-cols-2">{children}</div>
}

/** Label and value pairs. Leaves out anything the server did not measure. */
export function Facts({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-3">
      {items.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-neutral-400">{label}</dt>
          <dd className="mt-0.5 font-semibold text-white">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Snippet({ children }: { children: string }) {
  return <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-neutral-800 bg-neutral-950 p-3 font-mono text-sm leading-relaxed text-neutral-200">{children}</pre>
}

interface AskProps {
  label: string
  value: string
  onChange: (value: string) => void
  onSubmit: (value: string) => void
  submit: string
  busy: boolean
  maxLength: number
  examples: string[]
  placeholder?: string
}

/** A question box with examples that fill it and run straight away. */
export function Ask({ label, value, onChange, onSubmit, submit, busy, maxLength, examples, placeholder }: AskProps) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (value.trim()) onSubmit(value.trim()) }} className="max-w-3xl">
      <label htmlFor="ask" className="block text-sm font-medium text-neutral-200">{label}</label>
      <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
        <input id="ask" value={value} onChange={(e) => onChange(e.target.value)} maxLength={maxLength} placeholder={placeholder} className="field" />
        <button type="submit" disabled={busy || !value.trim()} className="btn-primary flex-shrink-0">{submit}</button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-neutral-400">
        Try
        {examples.map((example) => (
          <button key={example} type="button" disabled={busy} onClick={() => { onChange(example); onSubmit(example) }} className="rounded-lg border border-neutral-700 px-2.5 py-1 text-left text-neutral-200 hover:bg-neutral-800 disabled:opacity-50">{example}</button>
        ))}
      </div>
    </form>
  )
}

/** Ranked bars on one shared scale, with the number at the end of each. */
export function Meters({ items, max, color, format = String }: {
  items: Array<{ key: string; label: ReactNode; value: number }>
  max: number
  color: (value: number) => string
  format?: (value: number) => string
}) {
  return (
    <ul className="space-y-4">
      {items.map(({ key, label, value }) => (
        <li key={key} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,20rem)_1fr_3rem]">
          <span className="min-w-0 text-neutral-200">{label}</span>
          <span className="order-3 col-span-2 h-2 overflow-hidden rounded-r bg-neutral-800 sm:order-none sm:col-span-1" aria-hidden="true">
            <span className={`block h-full rounded-r ${color(value)}`} style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
          </span>
          <span className="text-right font-semibold text-white">{format(value)}</span>
        </li>
      ))}
    </ul>
  )
}
