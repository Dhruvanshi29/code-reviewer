import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { Search, ArrowRight } from 'lucide-react'
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts'
import { useFocusTrap } from '../hooks/useFocusTrap'

interface CommandItem {
  id: string
  label: string
  hint?: string
  group?: string
  action: () => void
}

interface Props {
  extraItems?: CommandItem[]
}

const NAV_ITEMS: Omit<CommandItem, 'action'>[] = [
  { id: 'go-app', label: 'Open Code Reviewer', hint: 'Editor + AI review', group: 'Navigate' },
  { id: 'go-executive', label: 'Executive Dashboard', group: 'Navigate' },
  { id: 'go-architecture', label: 'Architecture Dashboard', group: 'Navigate' },
  { id: 'go-intelligence', label: 'Repository Intelligence', group: 'Navigate' },
  { id: 'go-impact', label: 'Change Impact Analysis', group: 'Navigate' },
  { id: 'go-dependencies', label: 'Dependency Explorer', group: 'Navigate' },
  { id: 'go-dead-code', label: 'Dead Code Explorer', group: 'Navigate' },
  { id: 'go-root-cause', label: 'Root Cause Explorer', group: 'Navigate' },
  { id: 'go-health', label: 'Repository Health', group: 'Navigate' },
  { id: 'go-bug-intelligence', label: 'Bug Intelligence', group: 'Navigate' },
  { id: 'go-workflow-monitor', label: 'Workflow Monitor', group: 'Navigate' },
  { id: 'go-security-center', label: 'Security Command Center', group: 'Navigate' },
  { id: 'go-policy-studio', label: 'Policy Studio', group: 'Navigate' },
  { id: 'go-compliance', label: 'Compliance Overview', group: 'Navigate' },
  { id: 'go-knowledge-graph', label: 'Knowledge Graph Explorer', group: 'Navigate' },
  { id: 'go-repo-search', label: 'Semantic Repo Search', group: 'Navigate' },
  { id: 'go-admin-audit', label: 'Admin — Audit Log', group: 'Admin' },
]

const PATHS: Record<string, string> = {
  'go-app': '/app',
  'go-executive': '/executive',
  'go-architecture': '/architecture',
  'go-intelligence': '/intelligence',
  'go-impact': '/impact',
  'go-dependencies': '/dependencies',
  'go-dead-code': '/dead-code',
  'go-root-cause': '/root-cause',
  'go-health': '/health',
  'go-bug-intelligence': '/bug-intelligence',
  'go-workflow-monitor': '/workflow-monitor',
  'go-security-center': '/security-center',
  'go-policy-studio': '/policy-studio',
  'go-compliance': '/compliance',
  'go-knowledge-graph': '/knowledge-graph',
  'go-repo-search': '/repo-search',
  'go-admin-audit': '/admin/audit',
}

export default function CommandPalette({ extraItems = [] }: Props) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const containerRef = useFocusTrap<HTMLDivElement>(open, () => setOpen(false))

  const togglePalette = () => {
    if (open) {
      setOpen(false)
      return
    }
    setQuery('')
    setActiveIndex(0)
    setOpen(true)
  }

  useKeyboardShortcuts([
    {
      keys: 'mod+k',
      allowInInput: true,
      description: 'Open command palette',
      handler: togglePalette,
    },
  ])

  const items = useMemo<CommandItem[]>(() => {
    const base = NAV_ITEMS.map((item) => ({
      ...item,
      action: () => {
        const path = PATHS[item.id]
        if (path) navigate(path)
      },
    }))
    return [...base, ...extraItems]
  }, [extraItems, navigate])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.hint && item.hint.toLowerCase().includes(q)) ||
        (item.group && item.group.toLowerCase().includes(q))
    )
  }, [items, query])

  useEffect(() => {
    if (open) {
      // Focus once the animation has committed.
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  const selectedIndex = Math.min(activeIndex, Math.max(0, filtered.length - 1))

  const runAt = (i: number) => {
    const item = filtered[i]
    if (!item) return
    item.action()
    setOpen(false)
  }

  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((i) => Math.max(0, i - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      runAt(selectedIndex)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="cmdk-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[10000] flex items-start justify-center bg-slate-950/70 backdrop-blur-sm p-4 pt-24"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            ref={containerRef}
            key="cmdk-panel"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-slate-900/95 shadow-2xl ring-1 ring-white/5"
          >
            <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
              <Search aria-hidden="true" className="h-4 w-4 text-slate-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActiveIndex(0)
                }}
                onKeyDown={onKey}
                placeholder="Search commands, pages, actions…"
                aria-label="Search commands"
                className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <kbd className="hidden rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400 sm:inline">Esc</kbd>
            </div>
            <ul role="listbox" className="max-h-80 overflow-y-auto py-1">
              {filtered.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-slate-400">No matches</li>
              )}
              {filtered.map((item, i) => (
                <li
                  key={item.id}
                  role="option"
                  aria-selected={i === selectedIndex}
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => runAt(i)}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2 text-sm ${
                    i === selectedIndex ? 'bg-emerald-500/15 text-white' : 'text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{item.label}</div>
                    {item.hint && <div className="truncate text-xs text-slate-400">{item.hint}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    {item.group && (
                      <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-400">
                        {item.group}
                      </span>
                    )}
                    <ArrowRight aria-hidden="true" className="h-4 w-4 text-slate-500" />
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-white/10 bg-slate-950/70 px-4 py-2 text-[11px] text-slate-500">
              <span>
                <kbd className="rounded border border-white/10 bg-white/5 px-1">↑</kbd>{' '}
                <kbd className="rounded border border-white/10 bg-white/5 px-1">↓</kbd> to navigate
              </span>
              <span>
                <kbd className="rounded border border-white/10 bg-white/5 px-1">Enter</kbd> to run
              </span>
              <span>
                <kbd className="rounded border border-white/10 bg-white/5 px-1">⌘K</kbd> to toggle
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
