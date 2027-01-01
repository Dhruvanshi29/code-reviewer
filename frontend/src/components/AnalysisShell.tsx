import { useEffect, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { FlaskConical, Search } from 'lucide-react'
import Logo from './Logo'
import { NavMenu, SiteNav } from './SiteNav'
import { MORE_PAGES, NAV_GROUPS, openSearch } from '../lib/nav'
import { SAMPLE_PROJECT } from '../lib/sampleProject'
import { useReviewStore } from '../store/reviewStore'

interface Props {
  children: ReactNode
  /** The page shows illustrative data because the app has no real source for it. */
  sample?: string
  /** The page needs project files before it can say anything true. */
  needsFiles?: boolean
}

const PAGES = [...NAV_GROUPS.flatMap((g) => g.items), ...MORE_PAGES]

/** Frame for the dashboards: navigation, page title and a no-project state. */
export default function AnalysisShell({ children, sample, needsFiles = false }: Props) {
  const { pathname } = useLocation()
  const files = useReviewStore((s) => s.files)
  const setFiles = useReviewStore((s) => s.setFiles)
  const openFile = useReviewStore((s) => s.openFile)
  const name = PAGES.find((p) => p.path === pathname)?.label

  useEffect(() => {
    document.title = `${name ?? 'Workflow'} | CodeSpectra AI`
    return () => { document.title = 'CodeSpectra AI: code review in your browser' }
  }, [name])

  const loadSample = () => {
    setFiles(SAMPLE_PROJECT)
    openFile(SAMPLE_PROJECT[0].name)
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="hidden border-r border-neutral-800 bg-neutral-900 md:block">
        <div className="sticky top-0 h-dvh overflow-y-auto p-3">
          <div className="mb-3 px-2"><Logo /></div>
          <SiteNav />
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex items-center gap-1 border-b border-neutral-800 bg-neutral-900 px-2 py-1.5 md:hidden">
          <NavMenu />
          <Logo />
          <button onClick={openSearch} aria-label="Find a page" className="btn-tool ml-auto"><Search size={20} aria-hidden="true" /></button>
        </header>

        {sample && (
          <p className="flex gap-2 border-b border-amber-900 bg-amber-950 px-4 py-2.5 text-sm text-amber-200 md:px-8">
            <FlaskConical size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
            <span><strong>Sample data.</strong> {sample}</span>
          </p>
        )}

        <main className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
          {needsFiles && files.length === 0 ? (
            <div className="max-w-prose">
              <h1 className="text-2xl font-bold text-white md:text-3xl">{name}</h1>
              <p className="mt-3 text-neutral-300">This page works from your own files, and no project is loaded yet. Import a public GitHub repository, upload a folder or ZIP in the <Link to="/app" className="text-primary-300 underline underline-offset-4">editor</Link>, or look around with a small sample shop.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/app?import" className="btn-primary tap">Import from GitHub</Link>
                <button onClick={loadSample} className="btn-secondary">Use the sample project</button>
              </div>
            </div>
          ) : children}
        </main>
      </div>
    </div>
  )
}
