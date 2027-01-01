import { useState } from 'react'
import { getChangeImpact } from '../api/reviewApi'
import { BulletList, FileLinks, Page, Result, Section, Columns } from '../components/Page'
import { useRequest } from '../hooks/useRequest'
import { useReviewStore } from '../store/reviewStore'

export default function ChangeImpactAnalysis() {
  const files = useReviewStore((s) => s.files)
  const [target, setTarget] = useState(() => useReviewStore.getState().activeFile ?? files[0]?.name ?? '')
  const request = useRequest(getChangeImpact)
  return (
    <Page title="Change Impact" intro="Pick a file you plan to change and see what else it could affect.">
      <form onSubmit={(e) => { e.preventDefault(); request.run(files, target) }} className="max-w-3xl">
        <label htmlFor="target-file" className="block text-sm font-medium text-neutral-200">File to change</label>
        <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
          <select id="target-file" value={target} onChange={(e) => setTarget(e.target.value)} className="field">
            {files.map((f) => <option key={f.name}>{f.name}</option>)}
          </select>
          <button type="submit" disabled={request.busy || !target} className="btn-primary flex-shrink-0">Check impact</button>
        </div>
      </form>
      <Result request={request} label="Checking what depends on this file">
        {(data) => (
          <>
            <Section title={`If you change ${data.target_file}`}><p className="max-w-prose text-neutral-200">{data.blast_radius}</p></Section>
            <Columns>
              <Section title="Files affected"><FileLinks files={data.affected_files} empty="No other files." /></Section>
              <Section title="API routes affected"><BulletList items={data.affected_endpoints} empty="No routes." /></Section>
              <Section title="User actions affected"><BulletList items={data.affected_workflows} empty="None found." /></Section>
            </Columns>
          </>
        )}
      </Result>
    </Page>
  )
}
