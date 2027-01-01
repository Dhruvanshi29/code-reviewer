import type { WorkflowStatus, WorkflowType } from '../api/reviewApi'

export const WORKFLOWS: Record<WorkflowType, { title: string; path: string; description: string; start: string }> = {
  pr_review_swarm: {
    title: 'PR Review',
    path: '/workflow/pr-swarm',
    description: 'The AI reads your loaded files and lists what to fix before merging: security, speed, tests, structure and duplicate code.',
    start: 'Start review',
  },
  auto_fix_verifier: {
    title: 'Fix Approval',
    path: '/workflow/autofix',
    description: 'Paste a proposed change. It is checked only after you approve it.',
    start: 'Check this change',
  },
  release_captain: {
    title: 'Release Check',
    path: '/workflow/release-captain',
    description: 'Decides whether the loaded files are ready to release, and waits for your approval first.',
    start: 'Start release check',
  },
}

export const STATUS: Record<WorkflowStatus, string> = {
  queued: 'Waiting to start',
  pending: 'Not started',
  running: 'Running',
  waiting_approval: 'Needs your approval',
  completed: 'Done',
  rejected: 'Rejected',
  failed: 'Failed',
}
