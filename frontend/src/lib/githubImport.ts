import type { FileEntry } from '../store/reviewStore'
import { normalizeUploadPath } from './sourceFiles'

const MAX_IMPORT_FILES = 80
const MAX_FILE_BYTES = 100_000
const PARALLEL_DOWNLOADS = 8
const CODE_FILE = /\.(?:py|jsx?|mjs|cjs|tsx?|java|go|rs|cpp|cc|c|h|hpp|cs|rb|php|swift|kt|sql|sh)$/i

/** Code first, then docs and config; dot-folders last within each group. */
const rank = (path: string) => (CODE_FILE.test(path) ? 0 : 2) + (path.startsWith('.') ? 1 : 0)

export interface GitHubImport {
  files: FileEntry[]
  /** Source files found but left out because of the import limit. */
  omitted: number
}

interface ImportOptions {
  onProgress?: (done: number, total: number) => void
  signal?: AbortSignal
}

async function api<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`https://api.github.com/${path}`, { signal })
  if (res.status === 403 || res.status === 429) throw new Error('GitHub is limiting requests from your network. Try again in an hour.')
  if (res.status === 404) throw new Error('Not found. Check the link and make sure the repository is public.')
  if (!res.ok) throw new Error(`GitHub returned an error (${res.status}).`)
  return res.json() as Promise<T>
}

const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/')

async function rawFile(repo: string, ref: string, path: string, signal?: AbortSignal): Promise<string> {
  const res = await fetch(`https://raw.githubusercontent.com/${repo}/${encodePath(ref)}/${encodePath(path)}`, { signal })
  if (!res.ok) throw new Error('Could not download the file. Make sure the repository is public.')
  return res.text()
}

/** Import one file (/blob/ or raw link) or a whole public repository. */
export async function importFromGitHub(input: string, { onProgress, signal }: ImportOptions = {}): Promise<GitHubImport> {
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`)
  } catch {
    throw new Error('That does not look like a link.')
  }
  const host = url.hostname.replace(/^www\./, '')
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  const isRaw = host === 'raw.githubusercontent.com'
  if ((!isRaw && host !== 'github.com') || parts.length < 2) {
    throw new Error('Use a github.com repository or file link.')
  }
  const repo = `${parts[0]}/${parts[1].replace(/\.git$/, '')}`

  if (isRaw || parts[2] === 'blob') {
    const [ref, ...path] = parts.slice(isRaw ? 2 : 3)
    if (!path.length) throw new Error('That link does not point to a file.')
    return { files: [{ name: path.join('/'), content: await rawFile(repo, ref, path.join('/'), signal) }], omitted: 0 }
  }

  const ref = parts[2] === 'tree' && parts[3]
    ? parts[3]
    : (await api<{ default_branch: string }>(`repos/${repo}`, signal)).default_branch
  const folder = parts[2] === 'tree' ? parts.slice(4).join('/') : ''
  const { tree } = await api<{ tree: Array<{ path: string; type: string; size?: number }> }>(
    `repos/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
    signal,
  )
  const sources = tree
    .filter((e) => e.type === 'blob' && (e.size ?? 0) <= MAX_FILE_BYTES && normalizeUploadPath(e.path))
    .filter((e) => !folder || e.path.startsWith(`${folder}/`))
    // Code before docs and config, so the limit drops the least useful files.
    .sort((a, b) => rank(a.path) - rank(b.path))
  if (!sources.length) throw new Error('No supported source files were found there.')

  const wanted = sources.slice(0, MAX_IMPORT_FILES)
  const files: FileEntry[] = []
  onProgress?.(0, wanted.length)
  for (let i = 0; i < wanted.length; i += PARALLEL_DOWNLOADS) {
    const batch = await Promise.allSettled(
      wanted.slice(i, i + PARALLEL_DOWNLOADS).map(async (e) => ({ name: e.path, content: await rawFile(repo, ref, e.path, signal) })),
    )
    signal?.throwIfAborted()
    for (const result of batch) if (result.status === 'fulfilled') files.push(result.value)
    onProgress?.(Math.min(i + PARALLEL_DOWNLOADS, wanted.length), wanted.length)
  }
  if (!files.length) throw new Error('The files could not be downloaded. Please try again.')
  return { files, omitted: sources.length - files.length }
}
