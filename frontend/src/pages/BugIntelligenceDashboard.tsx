import { useState } from 'react'
import {
  analyzeCrossFileBugs, analyzeFailurePropagation, getBugIntelligence,
  type BugIntelligenceData, type CrossFileBugsData, type FailurePropagationData,
} from '../api/reviewApi'
import FileLink from '../components/FileLink'
import { Columns, Empty, Facts, FileLinks, Meters, Page, Result, Section, Severity } from '../components/Page'
import { useAnalysis } from '../hooks/useRequest'
import type { FileEntry } from '../store/reviewStore'

const TABS = ['Overview', 'Risk by file', 'If something fails', 'Across files'] as const

const loadPropagation = (files: FileEntry[]) => analyzeFailurePropagation(files, {})
const loadCrossFile = (files: FileEntry[]) => analyzeCrossFileBugs(files, {})

/** Risk runs the other way to a health score: higher is worse. */
const riskBar = (risk: number) => (risk >= 70 ? 'bg-red-400' : risk >= 40 ? 'bg-amber-400' : 'bg-emerald-400')

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function Overview({ data, onShowFiles }: { data: BugIntelligenceData; onShowFiles: () => void }) {
  const { repository_analysis: repo, file_risks, recommendations } = data
  const riskiest = [...file_risks].sort((a, b) => b.risk_score - a.risk_score)
  return (
    <>
      <Facts items={[
        ['Overall risk', <span key="r" className="inline-flex items-center gap-2">{repo.overall_risk_score} of 100 <Severity level={repo.risk_level} /></span>],
        ['Issues found', repo.issues_found],
        ['Critical', repo.critical_issues],
      ]} />
      <Section title="Riskiest files">
        {riskiest.length ? (
          <>
            <Meters
              max={100}
              color={riskBar}
              items={riskiest.slice(0, 8).map((f) => ({ key: f.file, label: <FileLink file={f.file} />, value: f.risk_score }))}
            />
            <button onClick={onShowFiles} className="btn-secondary mt-5">See why each file is risky</button>
          </>
        ) : <Empty>No risky files found.</Empty>}
      </Section>
      <Section title="What to do first">
        {recommendations.length ? (
          <ol className="space-y-3">
            {recommendations.slice(0, 5).map((rec, i) => (
              <li key={i} className="panel p-4 md:p-5">
                <div className="flex flex-wrap items-center gap-2"><Severity level={rec.priority} /><h3 className="font-semibold text-white">{rec.title}</h3></div>
                <p className="mt-2 max-w-prose text-neutral-300">{rec.description}</p>
                {rec.business_impact && <p className="mt-1 max-w-prose text-neutral-300">{rec.business_impact}</p>}
                {rec.estimated_effort && <p className="mt-2 text-sm text-neutral-400">Effort: {rec.estimated_effort}</p>}
              </li>
            ))}
          </ol>
        ) : <Empty>Nothing stands out. Your files look fine.</Empty>}
      </Section>
    </>
  )
}

function FileRisks({ data }: { data: BugIntelligenceData }) {
  if (!data.file_risks.length) return <Empty>No risky files found.</Empty>
  return (
    <ul className="space-y-3">
      {data.file_risks.map((risk) => {
        const m = risk.metrics ?? {}
        return (
          <li key={risk.file} className="panel space-y-4 p-4 md:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <Severity level={risk.risk_level} />
              <FileLink file={risk.file} />
              <span className="ml-auto text-sm text-neutral-300"><strong className="text-white">{risk.risk_score}</strong> of 100</span>
            </div>
            <ul className="max-w-prose list-disc space-y-1 pl-5 text-neutral-200 marker:text-neutral-500">
              {risk.reasons.map((reason, i) => <li key={i}>{reason}</li>)}
            </ul>
            <Facts items={[
              ['Lines', m.file_size_lines],
              ['Complexity', m.cyclomatic_complexity],
              ['Depends on', m.dependencies_count === undefined ? undefined : plural(m.dependencies_count, 'file')],
            ]} />
          </li>
        )
      })}
    </ul>
  )
}

function Propagation({ data }: { data: FailurePropagationData }) {
  if (!data.failure_chains.length) return <Empty>No chain of failures found. A problem in one file should stay there.</Empty>
  return (
    <ul className="space-y-3">
      {data.failure_chains.map((chain, i) => (
        <li key={i} className="panel space-y-4 p-4 md:p-5">
          <div>
            <h3 className="flex flex-wrap items-center gap-2 font-semibold text-white">{chain.failure_point} {chain.cascading_risk && <Severity level={chain.cascading_risk} />}</h3>
            <p className="mt-2 max-w-prose text-neutral-300">{chain.business_impact}</p>
          </div>
          <Columns>
            <div><h4 className="mb-2 text-sm text-neutral-400">Breaks first</h4><FileLinks files={chain.direct_impact} empty="Nothing else." /></div>
            <div><h4 className="mb-2 text-sm text-neutral-400">Breaks next</h4><FileLinks files={chain.secondary_impact} empty="Nothing else." /></div>
          </Columns>
          {chain.mitigation && <p className="max-w-prose text-neutral-200">{chain.mitigation}</p>}
          <Facts items={[['Type', chain.failure_type], ['Time to recover', chain.recovery_time_estimate]]} />
        </li>
      ))}
    </ul>
  )
}

function CrossFile({ data }: { data: CrossFileBugsData }) {
  if (!data.findings.length) return <Empty>No problems found between files.</Empty>
  return (
    <ul className="space-y-3">
      {data.findings.map((finding, i) => (
        <li key={i} className="panel space-y-4 p-4 md:p-5">
          <div>
            <h3 className="flex flex-wrap items-center gap-2 font-semibold text-white"><Severity level={finding.severity} /> {finding.issue_type}</h3>
            <p className="mt-2 max-w-prose text-neutral-300">{finding.problem}</p>
          </div>
          <FileLinks files={finding.files_involved} empty="No files listed." />
          {finding.recommended_fix && <p className="max-w-prose text-neutral-200"><strong className="text-white">Fix:</strong> {finding.recommended_fix}</p>}
          <Facts items={[
            ['Functions', finding.affected_functions?.join(', ')],
            ['Effort', finding.estimated_fix_effort],
            ['Repeated code', finding.code_duplication_score ? `${Math.round(finding.code_duplication_score * 100)}%` : undefined],
          ]} />
        </li>
      ))}
    </ul>
  )
}

export default function BugIntelligenceDashboard() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Overview')
  const bugs = useAnalysis(getBugIntelligence)
  const propagation = useAnalysis(loadPropagation)
  const crossFile = useAnalysis(loadCrossFile)

  return (
    <Page title="Bug Intelligence" intro="Which files are most likely to cause trouble, and what to fix first.">
      <div role="tablist" aria-label="Views" className="flex gap-1 overflow-x-auto border-b border-neutral-800">
        {TABS.map((name) => (
          <button
            key={name}
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className={`flex-shrink-0 border-b-2 px-3 py-2 text-base font-semibold md:text-sm ${tab === name ? 'border-primary-400 text-primary-300' : 'border-transparent text-neutral-400 hover:text-white'}`}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === 'Overview' && <Result request={bugs} label="Checking every file">{(data) => <Overview data={data} onShowFiles={() => setTab('Risk by file')} />}</Result>}
      {tab === 'Risk by file' && <Result request={bugs} label="Checking every file">{(data) => <FileRisks data={data} />}</Result>}
      {tab === 'If something fails' && <Result request={propagation} label="Tracing what each failure would break">{(data) => <Propagation data={data} />}</Result>}
      {tab === 'Across files' && <Result request={crossFile} label="Comparing files with each other">{(data) => <CrossFile data={data} />}</Result>}
    </Page>
  )
}
