import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Code2, Menu, Search, X } from 'lucide-react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { NAV_GROUPS, SHORTCUT_KEY, openSearch } from '../lib/nav'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `tap flex items-center gap-2 rounded-lg px-3 py-1.5 text-base md:text-sm ${
    isActive ? 'bg-primary-900 font-semibold text-primary-200' : 'text-neutral-300 hover:bg-neutral-800 hover:text-white'
  }`

export function SiteNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Pages" className="space-y-5">
      <div className="space-y-1">
        <button
          onClick={() => { onNavigate?.(); openSearch() }}
          className="flex w-full items-center gap-2 rounded-lg border border-neutral-700 px-3 py-1.5 text-left text-base text-neutral-400 hover:border-neutral-600 hover:text-white md:text-sm"
        >
          <Search size={16} aria-hidden="true" /> Find a page
          <kbd className="ml-auto hidden font-sans text-xs md:inline">{SHORTCUT_KEY} K</kbd>
        </button>
        <NavLink to="/app" onClick={onNavigate} className={linkClass}>
          <Code2 size={16} aria-hidden="true" /> Editor
        </NavLink>
      </div>
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <h2 className="px-3 pb-1 text-sm font-semibold text-neutral-500">{group.title}</h2>
          {group.items.map((item) => (
            <NavLink key={item.path} to={item.path} onClick={onNavigate} className={linkClass}>{item.label}</NavLink>
          ))}
        </div>
      ))}
    </nav>
  )
}

/** Menu button that opens the same navigation as a drawer. */
export function NavMenu({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className={`btn-tool ${className}`}>
        <Menu size={20} aria-hidden="true" />
      </button>
      {open && <Drawer onClose={close} />}
    </>
  )
}

function Drawer({ onClose }: { onClose: () => void }) {
  const ref = useFocusTrap<HTMLDivElement>(true, onClose)
  return (
    <div className="fixed inset-0 z-[90] flex" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div ref={ref} className="relative h-full w-72 max-w-[85vw] overflow-y-auto border-r border-neutral-800 bg-neutral-900 p-3">
        <div className="mb-2 flex items-center justify-between pl-3">
          <span className="font-bold text-white">Menu</span>
          <button onClick={onClose} aria-label="Close menu" className="btn-tool"><X size={20} aria-hidden="true" /></button>
        </div>
        <SiteNav onNavigate={onClose} />
      </div>
    </div>
  )
}
