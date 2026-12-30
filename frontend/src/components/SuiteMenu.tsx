import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, LayoutGrid } from 'lucide-react'
import { useDismiss } from '../hooks/useDismiss'

const GROUPS = [
  {
    title: 'Find problems',
    color: 'text-indigo-400',
    items: [
      ['Bug Intelligence', '/bug-intelligence'],
      ['Risk Heatmap', '/heatmap'],
      ['Security Center', '/security-center'],
      ['Dead Code', '/dead-code'],
      ['Root Cause', '/root-cause'],
      ['Auto-Remediation', '/auto-remediation'],
    ],
  },
  {
    title: 'Understand the code',
    color: 'text-cyan-400',
    items: [
      ['Architecture', '/architecture'],
      ['Dependencies', '/dependencies'],
      ['Knowledge Graph', '/knowledge-graph'],
      ['Code Search', '/repo-search'],
      ['Onboarding Plan', '/onboarding'],
    ],
  },
  {
    title: 'Plan and track',
    color: 'text-amber-400',
    items: [
      ['Health Scores', '/executive'],
      ['Change Impact', '/impact'],
      ['Failure Simulation', '/simulation'],
      ['Migration Planner', '/migration'],
      ['Workflows', '/workflow-monitor'],
    ],
  },
] as const

export default function SuiteMenu() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const ref = useDismiss<HTMLDivElement>(open, close)

  return (
    <div ref={ref} className="flex-shrink-0 md:relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Platform Suite"
        className="flex items-center gap-1.5 rounded-lg border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-300 transition-colors hover:bg-indigo-500/20 hover:text-white"
      >
        <LayoutGrid size={12} className="text-indigo-400" /> <span className="hidden sm:inline">Platform Suite</span> <ChevronDown size={10} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="absolute left-2 right-2 top-full z-50 mt-1 max-h-[75vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0d0a1f] p-3 shadow-2xl md:left-0 md:right-auto md:w-[560px]"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              {GROUPS.map((group) => (
                <div key={group.title}>
                  <div className={`px-2 py-1.5 text-[11px] font-bold ${group.color}`}>{group.title}</div>
                  {group.items.map(([label, path]) => (
                    <button
                      key={path}
                      onClick={() => { close(); navigate(path) }}
                      className="w-full rounded-lg px-2 py-2 text-left text-xs text-gray-200 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
