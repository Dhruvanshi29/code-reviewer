import { useState } from 'react'
import { getRootCause } from '../api/reviewApi'
import { Ask, BulletList, Columns, FileLinks, Page, Result, Section } from '../components/Page'
import MessageText from '../components/MessageText'
import { useRequest } from '../hooks/useRequest'
import { useReviewStore } from '../store/reviewStore'

const EXAMPLES = ['The app slows down as data grows', 'Errors disappear without a message', 'Saving fails for some users']

export default function RootCauseExplorer() {
  const files = useReviewStore((s) => s.files)
  const [issue, setIssue] = useState('')
  const request = useRequest(getRootCause)
  return (
    <Page title="Root Cause" intro="Describe what goes wrong and get the most likely place it starts.">
      <Ask label="What goes wrong?" value={issue} onChange={setIssue} onSubmit={(text) => request.run(files, text)} submit="Find the cause" busy={request.busy} maxLength={2000} examples={EXAMPLES} />
      <Result request={request} label="Tracing the problem through your files">
        {(data) => (
          <>
            <Section title="Likely cause"><div className="max-w-prose text-neutral-200"><MessageText text={data.root_cause} /></div></Section>
            <Section title="How to fix it"><div className="max-w-prose text-neutral-200"><MessageText text={data.recommended_fix} /></div></Section>
            <Columns>
              <Section title="Files involved"><FileLinks files={data.affected_files} empty="No files named." /></Section>
              <Section title="Parts of the project"><BulletList items={data.affected_modules} empty="None named." /></Section>
            </Columns>
          </>
        )}
      </Result>
    </Page>
  )
}
