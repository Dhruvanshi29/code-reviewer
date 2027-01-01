export interface NavItem { label: string; path: string }

/** The only place page names live. The menu, search and page titles all use it. */
export const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Find problems',
    items: [
      { label: 'Bug Intelligence', path: '/bug-intelligence' },
      { label: 'Risk Heatmap', path: '/heatmap' },
      { label: 'Security Center', path: '/security-center' },
      { label: 'Dead Code', path: '/dead-code' },
      { label: 'Root Cause', path: '/root-cause' },
      { label: 'Auto-Remediation', path: '/auto-remediation' },
    ],
  },
  {
    title: 'Understand the code',
    items: [
      { label: 'Architecture', path: '/architecture' },
      { label: 'Dependencies', path: '/dependencies' },
      { label: 'Knowledge Graph', path: '/knowledge-graph' },
      { label: 'Code Search', path: '/repo-search' },
      { label: 'Onboarding Plan', path: '/onboarding' },
    ],
  },
  {
    title: 'Plan and track',
    items: [
      { label: 'Health Scores', path: '/executive' },
      { label: 'Change Impact', path: '/impact' },
      { label: 'Failure Simulation', path: '/simulation' },
      { label: 'Migration Planner', path: '/migration' },
      { label: 'Workflows', path: '/workflow-monitor' },
    ],
  },
]

/** Reachable from search, left out of the menu to keep it short. */
export const MORE_PAGES: NavItem[] = [
  { label: 'Repository Intelligence', path: '/intelligence' },
  { label: 'Repository Health', path: '/health' },
  { label: 'Policy Studio', path: '/policy-studio' },
  { label: 'Compliance', path: '/compliance' },
  { label: 'Audit Log', path: '/admin/audit' },
]

export const OPEN_SEARCH_EVENT = 'codespectra:open-search'
export const openSearch = () => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))

export const SHORTCUT_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
