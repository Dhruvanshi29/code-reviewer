import { useState } from 'react'
import { getDependencyMaps } from '../api/reviewApi'
import { Empty, FileLinks, Page, Result, Section } from '../components/Page'
import FileLink from '../components/FileLink'
import RankChart from '../components/RankChart'
import { useAnalysis } from '../hooks/useRequest'

const TABS = [
  ['file_dependencies', 'Files'],
  ['module_dependencies', 'Modules'],
  ['service_dependencies', 'Services'],
] as const

/** How many entries depend on each name, most used first. */
function mostUsed(map: Record<string, string[]>) {
  const counts = new Map<string, number>()
  for (const deps of Object.values(map)) for (const dep of new Set(deps)) counts.set(dep, (counts.get(dep) ?? 0) + 1)
  return [...counts].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8)
}

export default function DependencyExplorer() {
  const [tab, setTab] = useState<(typeof TABS)[number]>(TABS[0])
  const request = useAnalysis(getDependencyMaps)
  return (
    <Page title="Dependencies" intro="What each part of the project relies on. Be careful changing anything many others use.">
      <div className="flex gap-2" role="group" aria-label="Show">
        {TABS.map((t) => (
          <button key={t[0]} onClick={() => setTab(t)} aria-pressed={tab === t} className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${tab === t ? 'border-primary-400 bg-primary-900 text-primary-200' : 'border-neutral-700 text-neutral-300 hover:bg-neutral-800'}`}>{t[1]}</button>
        ))}
      </div>
      <Result request={request} label="Mapping dependencies">
        {(maps) => {
          const map = maps[tab[0]]
          const rows = Object.entries(map).filter(([, deps]) => deps.length > 0)
          if (!rows.length) return <Empty>No dependencies found between {tab[1].toLowerCase()}.</Empty>
          return (
            <>
              <Section title="Most used">
                <div className="max-w-3xl"><RankChart key={tab[0]} unit="Used by" data={mostUsed(map)} /></div>
              </Section>
              <Section title="Who depends on what">
                <ul className="divide-y divide-neutral-800 border-y border-neutral-800">
                  {rows.map(([name, deps]) => (
                    <li key={name} className="grid gap-2 py-4 md:grid-cols-[2fr_3fr] md:gap-6">
                      <FileLink file={name} />
                      <div className="flex gap-3"><span className="text-sm text-neutral-400">needs</span><FileLinks files={deps} empty="" /></div>
                    </li>
                  ))}
                </ul>
              </Section>
            </>
          )
        }}
      </Result>
    </Page>
  )
}
