import { getDeadCode } from '../api/reviewApi'
import FileLink from '../components/FileLink'
import { Empty, Page, Result } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'
import { useReviewStore } from '../store/reviewStore'

/** The server names the function, so find its line in the loaded file. */
function lineOf(content: string | undefined, name: string): number | undefined {
  const index = content?.split('\n').findIndex((line) => new RegExp(`\\b(def|function|class|const|let|var|func|fn)\\s+${name.replace(/\W/g, '\\$&')}\\b`).test(line)) ?? -1
  return index < 0 ? undefined : index + 1
}

export default function DeadCodeExplorer() {
  const files = useReviewStore((s) => s.files)
  const request = useAnalysis(getDeadCode)
  return (
    <Page title="Dead Code" intro="Code that looks unused in the files you loaded. Something outside them may still call it, so check before deleting.">
      <Result request={request} label="Looking for unused code">
        {({ dead_code }) => dead_code.length === 0 ? <Empty>No unused code found.</Empty> : (
          <ul className="space-y-3">
            {dead_code.map((item, i) => (
              <li key={i} className="panel p-4 md:p-5">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="break-all font-mono text-base font-semibold text-white">{item.entity_name}</h2>
                  <span className="text-sm text-neutral-400">{item.entity_type}</span>
                </div>
                <p className="mt-1"><FileLink file={item.file_name} line={lineOf(files.find((f) => f.name === item.file_name)?.content, item.entity_name)} /></p>
                <p className="mt-2 max-w-prose text-neutral-300">{item.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </Result>
    </Page>
  )
}
