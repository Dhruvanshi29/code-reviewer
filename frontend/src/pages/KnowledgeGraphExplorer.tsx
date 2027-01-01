import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { buildKnowledgeGraph, type KnowledgeGraphNode, type KnowledgeGraphResponse } from '../api/reviewApi'
import FileLink from '../components/FileLink'
import { Empty, Page, Result, Snippet } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'
import type { FileEntry } from '../store/reviewStore'

const LABELS: Record<KnowledgeGraphNode['type'], string> = {
  file: 'Files', function: 'Functions', class: 'Classes', dependency: 'Packages', api: 'API routes', test: 'Tests', owner: 'Owners',
}
const KIND: Record<KnowledgeGraphNode['type'], string> = {
  file: 'File', function: 'Function', class: 'Class', dependency: 'Package', api: 'API route', test: 'Test', owner: 'Owner',
}
const PAGE_SIZE = 50

const load = (files: FileEntry[]) => buildKnowledgeGraph(files)

function Node({ node, graph }: { node: KnowledgeGraphNode; graph: KnowledgeGraphResponse }) {
  const [open, setOpen] = useState(false)
  const name = (id: string) => graph.nodes.find((n) => n.id === id)?.name ?? id
  const links = open ? graph.edges.filter((e) => e.source_id === node.id || e.target_id === node.id) : []
  return (
    <li>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 rounded-lg px-2 py-2.5 text-left hover:bg-neutral-900">
        <ChevronRight size={16} className={`flex-shrink-0 text-neutral-400 transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
        <span className="min-w-0 break-all font-semibold text-white">{node.name}</span>
        <span className="ml-auto flex-shrink-0 text-sm text-neutral-400">{KIND[node.type]}</span>
      </button>
      {open && (
        <div className="space-y-3 pb-5 pl-8 pr-2">
          {node.file_path && <p><FileLink file={node.file_path} line={node.line_start} /></p>}
          {node.snippet && <Snippet>{node.snippet}</Snippet>}
          {links.length === 0 ? <Empty>Not connected to anything else.</Empty> : (
            <ul className="space-y-1 text-sm text-neutral-200">
              {links.map((edge, i) => (
                <li key={i} className="break-all"><strong>{name(edge.source_id)}</strong> <span className="text-neutral-400">{edge.type.replace(/_/g, ' ')}</span> <strong>{name(edge.target_id)}</strong></li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}

function Graph({ graph }: { graph: KnowledgeGraphResponse }) {
  const [type, setType] = useState<'all' | KnowledgeGraphNode['type']>('all')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const types = (Object.keys(LABELS) as KnowledgeGraphNode['type'][]).filter((t) => graph.nodes.some((n) => n.type === t))
  const nodes = graph.nodes.filter((n) => type === 'all' || n.type === type)
  if (!graph.nodes.length) return <Empty>Nothing to map. These files have no functions, classes or imports the app can read.</Empty>
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by kind">
        {(['all', ...types] as const).map((t) => (
          <button
            key={t}
            onClick={() => { setType(t); setLimit(PAGE_SIZE) }}
            aria-pressed={type === t}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${type === t ? 'border-primary-400 bg-primary-900 text-primary-200' : 'border-neutral-700 text-neutral-300 hover:bg-neutral-800'}`}
          >
            {t === 'all' ? 'All' : LABELS[t]} {t === 'all' ? graph.nodes.length : graph.nodes.filter((n) => n.type === t).length}
          </button>
        ))}
      </div>
      <ul className="mt-4 divide-y divide-neutral-800 border-y border-neutral-800">
        {nodes.slice(0, limit).map((node) => <Node key={node.id} node={node} graph={graph} />)}
      </ul>
      {nodes.length > limit && <button onClick={() => setLimit(limit + PAGE_SIZE)} className="btn-secondary mt-4">Show {Math.min(PAGE_SIZE, nodes.length - limit)} more</button>}
    </div>
  )
}

export default function KnowledgeGraphExplorer() {
  const request = useAnalysis(load)
  return (
    <Page title="Knowledge Graph" intro="Every file, function, class, route and package, and how they connect. Open one to see its links.">
      <Result request={request} label="Mapping your project">{(graph) => <Graph graph={graph} />}</Result>
    </Page>
  )
}
