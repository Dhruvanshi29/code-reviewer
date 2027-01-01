import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { MORE_PAGES, NAV_GROUPS, OPEN_SEARCH_EVENT } from '../lib/nav'

const PAGES = [
  { label: 'Editor', path: '/app', group: 'Review code' },
  ...NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.title }))),
  ...MORE_PAGES.map((item) => ({ ...item, group: 'More' })),
]

export default function CommandPalette() {
  const [open, setOpen] = useState(false)
  useKeyboardShortcuts([{ keys: 'mod+k', allowInInput: true, handler: () => setOpen((v) => !v) }])
  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener(OPEN_SEARCH_EVENT, show)
    return () => window.removeEventListener(OPEN_SEARCH_EVENT, show)
  }, [])
  return open ? <Palette onClose={() => setOpen(false)} /> : null
}

function Palette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const ref = useFocusTrap<HTMLDivElement>(true, onClose)

  const q = query.trim().toLowerCase()
  const matches = PAGES.filter((p) => `${p.label} ${p.group}`.toLowerCase().includes(q))

  const go = (path?: string) => {
    if (!path) return
    onClose()
    navigate(path)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = Math.max(0, Math.min(matches.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)))
      setActive(next)
      document.getElementById(`page-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(matches[active]?.path)
    }
  }

  return (
    <div className="fixed inset-0 z-[110] flex items-start justify-center p-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Find a page">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div ref={ref} className="relative w-full max-w-lg overflow-hidden rounded-xl border border-neutral-700 bg-neutral-900 shadow-lg shadow-black/40">
        <div className="flex items-center gap-3 border-b border-neutral-800 px-4">
          <Search size={18} className="flex-shrink-0 text-neutral-400" aria-hidden="true" />
          <input
            data-autofocus
            role="combobox"
            aria-expanded="true"
            aria-controls="page-list"
            aria-activedescendant={matches.length ? `page-${active}` : undefined}
            aria-label="Search pages"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0) }}
            onKeyDown={onKeyDown}
            placeholder="Search pages"
            className="min-w-0 flex-1 bg-transparent py-3.5 text-base text-white"
            style={{ outline: 'none' }}
          />
        </div>
        {matches.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-neutral-300">No page matches “{query}”. Try “security” or “scores”.</p>
        ) : (
          <ul id="page-list" role="listbox" aria-label="Pages" className="max-h-80 overflow-y-auto p-1.5">
            {matches.map((page, i) => (
              <li
                key={page.path}
                id={`page-${i}`}
                role="option"
                aria-selected={i === active}
                onPointerMove={() => setActive(i)}
                onClick={() => go(page.path)}
                className={`tap flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 md:text-sm ${i === active ? 'bg-primary-900 text-primary-200' : 'text-neutral-200'}`}
              >
                {page.label}
                <span className="text-sm text-neutral-400">{page.group}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
