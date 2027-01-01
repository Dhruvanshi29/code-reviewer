export interface Language {
  value: string
  label: string
  /** Monaco editor language id */
  monaco: string
  ext: string[]
}

export const AUTO_LANGUAGE = 'auto'

export const LANGUAGES: Language[] = [
  { value: 'python', label: 'Python', monaco: 'python', ext: ['py', 'pyw'] },
  { value: 'javascript', label: 'JavaScript', monaco: 'javascript', ext: ['js', 'jsx', 'mjs', 'cjs'] },
  { value: 'typescript', label: 'TypeScript', monaco: 'typescript', ext: ['ts', 'tsx'] },
  { value: 'java', label: 'Java', monaco: 'java', ext: ['java'] },
  { value: 'go', label: 'Go', monaco: 'go', ext: ['go'] },
  { value: 'rust', label: 'Rust', monaco: 'rust', ext: ['rs'] },
  { value: 'c', label: 'C', monaco: 'c', ext: ['c', 'h'] },
  { value: 'cpp', label: 'C++', monaco: 'cpp', ext: ['cpp', 'cc', 'cxx', 'hpp'] },
  { value: 'csharp', label: 'C#', monaco: 'csharp', ext: ['cs'] },
  { value: 'php', label: 'PHP', monaco: 'php', ext: ['php'] },
  { value: 'ruby', label: 'Ruby', monaco: 'ruby', ext: ['rb'] },
  { value: 'kotlin', label: 'Kotlin', monaco: 'kotlin', ext: ['kt', 'kts'] },
  { value: 'swift', label: 'Swift', monaco: 'swift', ext: ['swift'] },
  { value: 'shell', label: 'Shell', monaco: 'shell', ext: ['sh', 'bash'] },
  { value: 'sql', label: 'SQL', monaco: 'sql', ext: ['sql'] },
]

export function languageFromName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  return LANGUAGES.find((l) => l.ext.includes(ext))?.value ?? AUTO_LANGUAGE
}

/** Accepts a stored value or a label returned by the API, such as "C#". */
export function monacoLanguage(language: string): string {
  const key = language.toLowerCase()
  return LANGUAGES.find((l) => l.value === key || l.label.toLowerCase() === key)?.monaco ?? 'plaintext'
}

const HINTS: Array<[string, RegExp]> = [
  ['php', /<\?php/],
  ['cpp', /^\s*#include\b/m],
  ['go', /^package \w+/m],
  ['python', /^\s*(def \w+\(|from [\w.]+ import |import [\w.]+\s*$)/m],
  ['rust', /\bfn \w+.*\{/],
  ['java', /\bpublic (static |final |abstract )*(class|interface|void)\b/],
  ['typescript', /\b(interface \w+ \{|: (string|number|boolean)\b)/],
  ['javascript', /\b(const|let|var|function)\b|=>/],
  ['sql', /^\s*(select|insert|create|update)\b/im],
]

/** Rough guess for editor colors only. The server decides the real language. */
export const guessMonaco = (code: string): string => HINTS.find(([, pattern]) => pattern.test(code))?.[0] ?? 'plaintext'
