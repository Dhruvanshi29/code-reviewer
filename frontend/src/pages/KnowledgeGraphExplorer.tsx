import { useEffect, useMemo, useState } from 'react'
import { Boxes, FileCode2, GitBranchPlus, Orbit, ShieldCheck, TestTube2 } from 'lucide-react'

import { buildKnowledgeGraph, type KnowledgeGraphEdge, type KnowledgeGraphNode, type KnowledgeGraphResponse } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

const TYPE_STYLES: Record<KnowledgeGraphNode['type'], string> = {
  file: 'border-sky-500/30 bg-sky-500/10 text-sky-200',
  function: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  class: 'border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-200',
  dependency: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  api: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200',
  test: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
  owner: 'border-violet-500/30 bg-violet-500/10 text-violet-200',
}

export default function KnowledgeGraphExplorer() {
  const files = useReviewStore((state) => state.files)
  const [graph, setGraph] = useState<KnowledgeGraphResponse | null>(null)
  const [activeType, setActiveType] = useState<'all' | KnowledgeGraphNode['type']>('all')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [loading, setLoading] = useState(files.length > 0)

  useEffect(() => {
    if (files.length === 0) return
    let isMounted = true
    buildKnowledgeGraph(files)
      .then((data) => {
        if (isMounted) {
          setGraph(data)
          setSelectedNodeId(data.nodes[0]?.id ?? null)
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [files])

  const filteredNodes = useMemo(() => {
    if (!graph) return []
    return graph.nodes.filter((node) => activeType === 'all' || node.type === activeType)
  }, [graph, activeType])

  const selectedNode = graph?.nodes.find((node) => node.id === selectedNodeId) ?? filteredNodes[0] ?? null
  const relatedEdges = useMemo(() => {
    if (!graph || !selectedNode) return []
    return graph.edges.filter((edge) => edge.source_id === selectedNode.id || edge.target_id === selectedNode.id)
  }, [graph, selectedNode])

  const edgeLabel = (edge: KnowledgeGraphEdge) => {
    if (!graph) return edge.type
    const source = graph.nodes.find((node) => node.id === edge.source_id)?.name ?? edge.source_id
    const target = graph.nodes.find((node) => node.id === edge.target_id)?.name ?? edge.target_id
    return `${source} -> ${target}`
  }

  return (
    <div className="min-h-screen bg-[#07121a] px-4 md:px-6 py-6 md:py-8 text-neutral-100">
      <div className="mx-auto max-w-7xl space-y-6 md:space-y-8">
        <header className="rounded-2xl md:rounded-[30px] border border-teal-500/20 bg-[radial-gradient(circle_at_top_left,_rgba(45,212,191,0.16),_transparent_48%),linear-gradient(180deg,_rgba(7,18,26,0.96),_rgba(10,16,24,0.96))] p-4 md:p-8">
          <div className="flex items-center gap-2 md:gap-3">
            <Orbit className="h-6 w-6 md:h-8 md:w-8 text-teal-300" />
            <div>
              <p className="text-xs md:text-sm uppercase tracking-[0.28em] text-teal-300">Phase 5</p>
              <h1 className="text-2xl md:text-4xl font-black text-white">Repository Knowledge Graph</h1>
            </div>
          </div>
          <p className="mt-3 md:mt-4 max-w-3xl text-xs md:text-sm leading-5 md:leading-6 text-neutral-300">
            Explore files, functions, classes, APIs, tests, dependencies, and owners with direct evidence back to source locations.
          </p>
        </header>

        {!graph && !loading && (
          <div className="rounded-2xl md:rounded-[28px] border border-dashed border-neutral-700 bg-neutral-900/40 p-6 md:p-8 text-center text-neutral-400 text-sm md:text-base">
            Upload or import repository files in the main app, then open this page to build the graph.
          </div>
        )}

        {loading && (
          <div className="rounded-2xl md:rounded-[28px] border border-neutral-800 bg-neutral-900/60 p-6 md:p-8 text-center text-neutral-300 text-sm md:text-base">
            Building repository graph...
          </div>
        )}

        {graph && (
          <>
            <section className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3 md:p-5">
                <Boxes className="h-5 w-5 md:h-6 md:w-6 text-teal-300" />
                <p className="mt-3 md:mt-4 text-xs uppercase tracking-[0.24em] text-neutral-500">Nodes</p>
                <p className="mt-2 text-2xl md:text-3xl font-bold text-white">{graph.nodes.length}</p>
              </div>
              <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3 md:p-5">
                <GitBranchPlus className="h-5 w-5 md:h-6 md:w-6 text-cyan-300" />
                <p className="mt-3 md:mt-4 text-xs uppercase tracking-[0.24em] text-neutral-500">Edges</p>
                <p className="mt-2 text-2xl md:text-3xl font-bold text-white">{graph.edges.length}</p>
              </div>
              <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3 md:p-5">
                <ShieldCheck className="h-5 w-5 md:h-6 md:w-6 text-amber-300" />
                <p className="mt-3 md:mt-4 text-xs uppercase tracking-[0.24em] text-neutral-500">Critical Files</p>
                <p className="mt-2 text-2xl md:text-3xl font-bold text-white">{graph.summary.critical_files.length}</p>
              </div>
              <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-neutral-900/70 p-3 md:p-5">
                <TestTube2 className="h-5 w-5 md:h-6 md:w-6 text-rose-300" />
                <p className="mt-3 md:mt-4 text-xs uppercase tracking-[0.24em] text-neutral-500">Important APIs</p>
                <p className="mt-2 text-2xl md:text-3xl font-bold text-white">{graph.summary.important_apis.length}</p>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-4 md:gap-6">
              <section className="rounded-2xl md:rounded-[28px] border border-neutral-800 bg-neutral-900/60 p-4 md:p-6">
                <div className="flex flex-wrap gap-2">
                  {(['all', 'file', 'function', 'class', 'dependency', 'api', 'test', 'owner'] as const).map((type) => (
                    <button
                      key={type}
                      onClick={() => setActiveType(type)}
                      className={`rounded-full border px-2 md:px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${activeType === type ? 'border-teal-400 bg-teal-400/10 text-teal-200' : 'border-neutral-700 text-neutral-400'}`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
                <div className="mt-4 md:mt-5 space-y-2 md:space-y-3">
                  {filteredNodes.map((node) => (
                    <button
                      key={node.id}
                      onClick={() => setSelectedNodeId(node.id)}
                      className={`w-full rounded-xl md:rounded-2xl border p-3 md:p-4 text-left ${selectedNode?.id === node.id ? 'border-teal-400/60 bg-teal-400/5' : 'border-neutral-800 bg-black/20'}`}
                    >
                      <div className="flex items-start justify-between gap-3 md:gap-4">
                        <div>
                          <p className={`inline-flex rounded-full border px-1.5 md:px-2 py-0.5 md:py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-[0.22em] ${TYPE_STYLES[node.type]}`}>{node.type}</p>
                          <p className="mt-2 md:mt-3 text-xs md:text-sm font-semibold text-white">{node.name}</p>
                          <p className="mt-1 text-[10px] md:text-xs text-neutral-500">{node.file_path}{node.line_start ? `:${node.line_start}` : ''}</p>
                        </div>
                        <FileCode2 className="h-4 w-4 md:h-5 md:w-5 text-neutral-500" />
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <section className="space-y-4 md:space-y-6">
                {selectedNode ? (
                  <>
                    <div className="rounded-2xl md:rounded-[28px] border border-neutral-800 bg-neutral-900/60 p-4 md:p-6">
                      <div className="flex items-start justify-between gap-3 md:gap-4">
                        <div>
                          <p className={`inline-flex rounded-full border px-1.5 md:px-2 py-0.5 md:py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-[0.22em] ${TYPE_STYLES[selectedNode.type]}`}>{selectedNode.type}</p>
                          <h2 className="mt-2 md:mt-3 text-xl md:text-2xl font-bold text-white">{selectedNode.name}</h2>
                          <p className="mt-2 text-xs md:text-sm text-neutral-400">{selectedNode.file_path}{selectedNode.line_start ? `:${selectedNode.line_start}` : ''}</p>
                        </div>
                      </div>
                      <pre className="mt-4 md:mt-5 overflow-x-auto whitespace-pre-wrap rounded-xl md:rounded-2xl bg-black/20 p-3 md:p-4 text-xs md:text-sm text-neutral-300">{selectedNode.snippet || 'No snippet available.'}</pre>
                    </div>

                    <div className="rounded-2xl md:rounded-[28px] border border-neutral-800 bg-neutral-900/60 p-4 md:p-6">
                      <h3 className="text-base md:text-lg font-bold text-white">Relationships</h3>
                      <div className="mt-3 md:mt-4 space-y-2 md:space-y-3">
                        {relatedEdges.length === 0 ? (
                          <p className="text-xs md:text-sm text-neutral-500">No edges connected to this node.</p>
                        ) : (
                          relatedEdges.map((edge, index) => (
                            <div key={`${edge.source_id}-${edge.target_id}-${index}`} className="rounded-xl md:rounded-2xl bg-black/20 p-3 md:p-4">
                              <p className="text-xs uppercase tracking-[0.18em] text-cyan-300">{edge.type}</p>
                              <p className="mt-2 text-xs md:text-sm font-semibold text-white">{edgeLabel(edge)}</p>
                              <p className="mt-2 text-xs md:text-sm text-neutral-400">{edge.reasoning}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="rounded-2xl md:rounded-[28px] border border-dashed border-neutral-700 bg-neutral-900/40 p-6 md:p-8 text-center text-neutral-400 text-sm md:text-base">
                    Select a node to inspect its evidence and relationships.
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
