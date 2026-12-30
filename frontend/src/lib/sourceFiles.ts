import type { FileEntry } from '../store/reviewStore'

export const MAX_UPLOAD_FILES = 200
export const MAX_UPLOAD_BYTES = 2_000_000

const SOURCE_EXTENSIONS = ['.py', '.js', '.ts', '.tsx', '.jsx', '.mjs', '.cjs', '.java', '.go', '.rs', '.cpp', '.cc', '.c', '.h', '.hpp', '.cs', '.rb', '.php', '.swift', '.kt', '.md', '.txt', '.json', '.yaml', '.yml', '.toml', '.sh', '.sql', '.css', '.html']
const SENSITIVE_PATH = /(^|\/)(?:\.env(?:\.|$)|id_rsa(?:\.pub)?$|credentials(?:\.json)?$|secrets?\.(?:json|ya?ml)$|[^/]+\.(?:pem|key|p12|pfx)$)/i
const GENERATED_PATH = /(^|\/)(?:node_modules|\.git|\.venv|venv|vendor|dist|build|coverage|__pycache__)(\/|$)|(^|\/)(?:package-lock\.json|[^/]+\.min\.(?:js|css))$/i

/** A clean relative path, or null for secret, generated or non-source files. */
export function normalizeUploadPath(path: string): string | null {
  const normalized = path.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!normalized || normalized.split('/').includes('..')) return null
  if (GENERATED_PATH.test(normalized) || SENSITIVE_PATH.test(normalized)) return null
  if (!SOURCE_EXTENSIONS.some((ext) => normalized.toLowerCase().endsWith(ext))) return null
  return normalized
}

export function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength
}

/** Merge new files into the project, skipping any that exceed the limits. */
export function mergeFiles(current: FileEntry[], incoming: FileEntry[]) {
  const merged = new Map(current.map((file) => [file.name, file]))
  let totalBytes = current.reduce((total, file) => total + byteLength(file.content), 0)
  const accepted: FileEntry[] = []
  for (const file of incoming) {
    const previous = merged.get(file.name)
    const nextTotal = totalBytes - (previous ? byteLength(previous.content) : 0) + byteLength(file.content)
    if ((!previous && merged.size >= MAX_UPLOAD_FILES) || nextTotal > MAX_UPLOAD_BYTES) continue
    merged.set(file.name, file)
    totalBytes = nextTotal
    accepted.push(file)
  }
  return { files: [...merged.values()], accepted, skipped: incoming.length - accepted.length }
}
