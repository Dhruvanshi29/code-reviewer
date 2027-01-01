import { useState } from 'react'
import { API_BASE_URL, runSecurityScan, type JobStatusResponse, type SecurityScanResponse } from '../api/reviewApi'
import FileLink from '../components/FileLink'
import { Facts, Page, Result, Severity, Snippet } from '../components/Page'
import { useRequest } from '../hooks/useRequest'
import { useReviewStore, type FileEntry } from '../store/reviewStore'

const ORDER = ['critical', 'high', 'medium', 'low', 'info']

/** Waits for a background scan, reporting progress from 0 to 1. */
function followJob(job: JobStatusResponse, onProgress: (progress: number) => void): Promise<SecurityScanResponse> {
  return new Promise((resolve, reject) => {
    const stream = new EventSource(`${API_BASE_URL}/platform/jobs/${job.id}/stream`)
    const fail = (message: string) => { stream.close(); reject(new Error(message)) }
    stream.onmessage = (event) => {
      if (event.data === '[DONE]') return fail('The scan ended without a result. Run it again.')
      const update = JSON.parse(event.data) as JobStatusResponse
      onProgress(update.progress)
      if (update.status === 'failed') return fail(update.error || 'The scan failed. Run it again.')
      if (update.status === 'completed' && update.result) {
        stream.close()
        resolve(update.result as unknown as SecurityScanResponse)
      }
    }
    stream.onerror = () => fail('The connection dropped during the scan. Run it again.')
  })
}

async function scan(files: FileEntry[], onProgress: (progress: number) => void): Promise<SecurityScanResponse> {
  onProgress(0)
  const response = await runSecurityScan(files, [], true)
  return 'job_type' in response ? followJob(response, onProgress) : response
}

export default function SecurityCommandCenter() {
  const files = useReviewStore((s) => s.files)
  const [progress, setProgress] = useState(0)
  const request = useRequest(scan)

  return (
    <Page title="Security Center" intro="Looks for leaked secrets, unsafe packages, risky settings and license problems in your files.">
      <div>
        <button onClick={() => request.run(files, setProgress)} disabled={request.busy} className="btn-primary">
          {request.busy ? 'Scanning' : request.data ? 'Scan again' : `Scan ${files.length} ${files.length === 1 ? 'file' : 'files'}`}
        </button>
        {request.busy && (
          <div className="mt-4 h-1.5 max-w-md overflow-hidden rounded-full bg-neutral-800" aria-hidden="true">
            <div className="h-full bg-primary-400 transition-[width]" style={{ width: `${Math.max(4, progress * 100)}%` }} />
          </div>
        )}
      </div>

      <Result request={request} label="Scanning your files">
        {({ findings, overview }) => findings.length === 0 ? (
          <div className="panel p-5">
            <p className="font-semibold text-white">Scan complete, no issues found</p>
            <p className="mt-1 max-w-prose text-sm text-neutral-300">These are pattern checks, so they can miss problems. Review sensitive code yourself as well.</p>
          </div>
        ) : (
          <>
            <Facts items={[['Findings', overview.total_findings], ['Critical', overview.critical], ['High', overview.high], ['Medium', overview.medium], ['Low', overview.low + overview.info]]} />
            <ul className="space-y-3">
              {[...findings].sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity)).map((finding) => (
                <li key={finding.id} className="panel space-y-3 p-4 md:p-5">
                  <div className="flex flex-wrap items-center gap-2"><Severity level={finding.severity} /><h2 className="text-base font-semibold text-white">{finding.title}</h2></div>
                  <p className="max-w-prose text-neutral-300">{finding.summary}</p>
                  {finding.file_path && <p><FileLink file={finding.file_path} line={finding.line_start} /></p>}
                  {finding.snippet && <Snippet>{finding.snippet}</Snippet>}
                  {finding.suggested_fix && <p className="max-w-prose text-neutral-200"><strong className="text-white">Fix:</strong> {finding.suggested_fix}</p>}
                  {finding.reasoning && (
                    <details>
                      <summary className="tap cursor-pointer py-1 text-sm text-neutral-300 hover:text-white">Why this was flagged</summary>
                      <p className="mt-1 max-w-prose text-sm text-neutral-300">{finding.reasoning}</p>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </Result>
    </Page>
  )
}
