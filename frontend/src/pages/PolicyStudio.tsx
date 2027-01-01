import { useState } from 'react'
import { evaluatePolicies, type SecurityPolicy } from '../api/reviewApi'
import { Page, Result } from '../components/Page'
import { useRequest } from '../hooks/useRequest'
import { useReviewStore } from '../store/reviewStore'

const DEFAULT_POLICY = JSON.stringify([
  {
    name: 'Block high risk',
    description: 'Fail when a high or critical problem, or any secret, is found.',
    rules: [
      { rule_type: 'max_severity', value: 'medium' },
      { rule_type: 'blocked_tag', value: 'secret' },
    ],
  },
], null, 2)

export default function PolicyStudio() {
  const files = useReviewStore((s) => s.files)
  const [text, setText] = useState(DEFAULT_POLICY)
  const [invalid, setInvalid] = useState<string | null>(null)
  const request = useRequest(evaluatePolicies)

  const check = () => {
    try {
      const policies = JSON.parse(text) as SecurityPolicy[]
      if (!Array.isArray(policies)) throw new Error('The rules must be a list, starting with [ and ending with ].')
      setInvalid(null)
      request.run(files, policies)
    } catch (err) {
      setInvalid(err instanceof Error ? err.message : 'These rules are not valid JSON.')
    }
  }

  return (
    <Page title="Policy Studio" intro="Write rules your code must pass, then check your files against them.">
      <div className="max-w-3xl">
        <label htmlFor="policy" className="block text-sm font-medium text-neutral-200">Rules (JSON)</label>
        <textarea id="policy" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-invalid={invalid !== null} aria-describedby={invalid ? 'policy-error' : undefined} className="field mt-1.5 h-72 font-mono" />
        {invalid && <p id="policy-error" role="alert" className="mt-2 text-sm text-red-300">{invalid}</p>}
        <button onClick={check} disabled={request.busy} className="btn-primary mt-3">Check {files.length} {files.length === 1 ? 'file' : 'files'}</button>
      </div>
      <Result request={request} label="Checking your files">
        {(results) => (
          <ul className="max-w-3xl space-y-3">
            {results.map((result) => (
              <li key={result.id} className="panel space-y-2 p-4 md:p-5">
                <div className="flex flex-wrap items-center gap-2"><span className={result.passed ? 'badge-low' : 'badge-high'}>{result.passed ? 'Passed' : 'Failed'}</span><h2 className="text-base font-semibold text-white">{result.policy_name}</h2></div>
                <p className="text-neutral-300">{result.summary}</p>
                {result.violations.length > 0 && <ul className="list-disc space-y-1 pl-5 text-neutral-200">{result.violations.map((v, i) => <li key={i}>{v.message}</li>)}</ul>}
              </li>
            ))}
          </ul>
        )}
      </Result>
    </Page>
  )
}
