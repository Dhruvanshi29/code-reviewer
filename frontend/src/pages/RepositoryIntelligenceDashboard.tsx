import { Link } from 'react-router-dom'
import { Page } from '../components/Page'
import { MORE_PAGES, NAV_GROUPS } from '../lib/nav'

/** An index of every page, for people who want to see what is here. */
export default function RepositoryIntelligenceDashboard() {
  const groups = [...NAV_GROUPS, { title: 'More', items: MORE_PAGES.filter((p) => p.path !== '/intelligence') }]
  return (
    <Page title="Repository Intelligence" intro="Everything you can find out about a loaded project.">
      <div className="grid gap-8 sm:grid-cols-2">
        {groups.map((group) => (
          <section key={group.title}>
            <h2 className="text-lg font-bold text-white">{group.title}</h2>
            <ul className="mt-2">{group.items.map((item) => <li key={item.path}><Link to={item.path} className="tap inline-flex items-center py-1 text-primary-300 hover:underline">{item.label}</Link></li>)}</ul>
          </section>
        ))}
      </div>
    </Page>
  )
}
