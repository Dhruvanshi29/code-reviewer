import { useState } from 'react'
import type { FormEvent } from 'react'
import { Brain, Search, Sparkles } from 'lucide-react'

import { searchRepository, type SemanticSearchResponse } from '../api/reviewApi'
import { useReviewStore } from '../store/reviewStore'

const SUGGESTIONS = [
  'Where is the authentication flow implemented?',
  'Which files expose API endpoints?',
  'What tests cover the payment flow?',
  'Who owns the backend services?',
]

export default function SemanticRepoSearch() {
  const files = useReviewStore((state) => state.files)
  const [query, setQuery] = useState(SUGGESTIONS[0])
  const [response, setResponse] = useState<SemanticSearchResponse | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSearch = async (event?: FormEvent) => {
    event?.preventDefault()
    if (!query.trim()) return
    setLoading(true)
    try {
      const data = await searchRepository(query, files, 10)
      setResponse(data)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0b0f18] px-4 md:px-6 py-6 md:py-8 text-neutral-100">
      <div className="mx-auto max-w-6xl space-y-6 md:space-y-8">
        <header className="rounded-2xl md:rounded-[30px] border border-cyan-500/20 bg-[radial-gradient(circle_at_top_left,_rgba(34,211,238,0.18),_transparent_45%),linear-gradient(180deg,_rgba(11,15,24,0.96),_rgba(10,16,24,0.96))] p-4 md:p-8">
          <div className="flex items-center gap-2 md:gap-3">
            <Brain className="h-6 w-6 md:h-8 md:w-8 text-cyan-300" />
            <div>
              <p className="text-xs md:text-sm uppercase tracking-[0.28em] text-cyan-300">Phase 5</p>
              <h1 className="text-2xl md:text-4xl font-black text-white">Semantic Repo Search</h1>
            </div>
          </div>
          <p className="mt-3 md:mt-4 max-w-3xl text-xs md:text-sm leading-5 md:leading-6 text-neutral-300">
            Ask natural-language questions about the repository and get evidence-backed results anchored to real files and code snippets.
          </p>
        </header>

        <section className="rounded-2xl md:rounded-[30px] border border-neutral-800 bg-neutral-900/60 p-4 md:p-6">
          <form onSubmit={handleSearch} className="space-y-3 md:space-y-4">
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setQuery(suggestion)}
                  className="rounded-full border border-cyan-500/20 bg-cyan-500/5 px-2 md:px-3 py-1 text-xs font-semibold text-cyan-200"
                >
                  {suggestion}
                </button>
              ))}
            </div>
            <div className="flex flex-col md:flex-row gap-2 md:gap-3">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="flex-1 rounded-xl md:rounded-2xl border border-neutral-800 bg-black/20 px-3 md:px-4 py-3 md:py-4 text-xs md:text-sm text-neutral-200 outline-none"
                placeholder="Ask a repository question..."
              />
              <button type="submit" disabled={loading} className="rounded-xl md:rounded-2xl bg-cyan-400 px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-bold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60">
                <span className="inline-flex items-center gap-1.5 md:gap-2"><Search className="h-3 w-3 md:h-4 md:w-4" /> {loading ? 'Searching...' : 'Search'}</span>
              </button>
            </div>
          </form>
        </section>

        {response && (
          <section className="space-y-3 md:space-y-4">
            <div className="rounded-xl md:rounded-2xl border border-neutral-800 bg-neutral-900/60 p-3 md:p-5">
              <p className="text-xs uppercase tracking-[0.22em] text-neutral-500">Search Context</p>
              <p className="mt-2 text-xs md:text-sm text-neutral-300">Graph snapshot: {response.graph_snapshot_id} • Index: {response.index_id}</p>
            </div>
            {response.results.length === 0 ? (
              <div className="rounded-2xl md:rounded-[28px] border border-dashed border-neutral-700 bg-neutral-900/40 p-6 md:p-8 text-center text-neutral-400 text-sm md:text-base">
                No semantic matches were found for that query.
              </div>
            ) : (
              response.results.map((result) => (
                <div key={result.id} className="rounded-2xl md:rounded-[28px] border border-neutral-800 bg-neutral-900/60 p-4 md:p-6">
                  <div className="flex items-start justify-between gap-3 md:gap-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-cyan-300">{result.node_type}</p>
                      <h2 className="mt-2 text-lg md:text-xl font-bold text-white">{result.title}</h2>
                      <p className="mt-2 text-xs md:text-sm text-neutral-400">{result.file_path}{result.line_start ? `:${result.line_start}` : ''}</p>
                    </div>
                    <div className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2 md:px-3 py-1 text-xs font-bold text-cyan-200">
                      {(result.score * 100).toFixed(0)}%
                    </div>
                  </div>
                  <p className="mt-3 md:mt-4 text-xs md:text-sm text-neutral-300">{result.reasoning}</p>
                  <pre className="mt-3 md:mt-4 overflow-x-auto whitespace-pre-wrap rounded-xl md:rounded-2xl bg-black/20 p-3 md:p-4 text-xs md:text-sm text-neutral-300">{result.snippet || 'No snippet available.'}</pre>
                  <div className="mt-3 md:mt-4 flex flex-wrap gap-2">
                    {result.tags.map((tag) => (
                      <span key={tag} className="rounded-full border border-neutral-700 px-2 md:px-3 py-1 text-xs text-neutral-300">{tag}</span>
                    ))}
                  </div>
                  {result.evidence.length > 0 && (
                    <div className="mt-3 md:mt-4 rounded-xl md:rounded-2xl bg-black/20 p-3 md:p-4">
                      <div className="flex items-center gap-1.5 md:gap-2">
                        <Sparkles className="h-3 w-3 md:h-4 md:w-4 text-cyan-300" />
                        <p className="text-xs md:text-sm font-semibold text-white">Evidence</p>
                      </div>
                      <p className="mt-2 text-xs text-neutral-400">{result.evidence[0].file_path}{result.evidence[0].line_start ? `:${result.evidence[0].line_start}` : ''}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </section>
        )}
      </div>
    </div>
  )
}
