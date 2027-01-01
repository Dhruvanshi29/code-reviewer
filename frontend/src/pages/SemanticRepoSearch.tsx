import { useState } from 'react'
import { searchRepository } from '../api/reviewApi'
import FileLink from '../components/FileLink'
import { Ask, Page, Result, Snippet } from '../components/Page'
import { useRequest } from '../hooks/useRequest'
import { useReviewStore, type FileEntry } from '../store/reviewStore'

const EXAMPLES = ['Where do users sign in?', 'Which files define API routes?', 'Where is data saved?']
const search = (query: string, files: FileEntry[]) => searchRepository(query, files, 10)

export default function SemanticRepoSearch() {
  const files = useReviewStore((s) => s.files)
  const [query, setQuery] = useState('')
  const request = useRequest(search)
  return (
    <Page title="Code Search" intro="Ask where something happens, in plain words. Results open in the editor.">
      <Ask label="What are you looking for?" value={query} onChange={setQuery} onSubmit={(text) => request.run(text, files)} submit="Search" busy={request.busy} maxLength={500} examples={EXAMPLES} />
      <Result request={request} label="Searching your files">
        {({ results, query: asked }) => results.length === 0 ? (
          <div className="panel max-w-3xl p-5">
            <p className="font-semibold text-white">Nothing matches “{asked}”</p>
            <p className="mt-1 text-sm text-neutral-300">Use a word that would appear in the code, such as a function, route or table name.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {results.map((result) => (
              <li key={result.id} className="panel space-y-2 p-4 md:p-5">
                <div className="flex flex-wrap items-baseline gap-x-3"><h2 className="break-all text-base font-semibold text-white">{result.title}</h2><span className="text-sm text-neutral-400">{result.node_type}</span></div>
                <p><FileLink file={result.file_path} line={result.line_start} /></p>
                {result.snippet && <Snippet>{result.snippet}</Snippet>}
              </li>
            ))}
          </ul>
        )}
      </Result>
    </Page>
  )
}
