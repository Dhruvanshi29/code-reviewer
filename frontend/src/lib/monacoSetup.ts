import { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor'

type MonacoEnvironment = {
  getWorker: (_workerId: string, label: string) => Worker
}

export function configureMonaco(): void {
  const globalScope = self as typeof globalThis & { MonacoEnvironment?: MonacoEnvironment }
  globalScope.MonacoEnvironment = {
    getWorker(_workerId, label) {
      if (label === 'json') {
        return new Worker(new URL('../../node_modules/monaco-editor/esm/vs/language/json/json.worker.js', import.meta.url), { type: 'module' })
      }
      if (label === 'css' || label === 'scss' || label === 'less') {
        return new Worker(new URL('../../node_modules/monaco-editor/esm/vs/language/css/css.worker.js', import.meta.url), { type: 'module' })
      }
      if (label === 'html' || label === 'handlebars' || label === 'razor') {
        return new Worker(new URL('../../node_modules/monaco-editor/esm/vs/language/html/html.worker.js', import.meta.url), { type: 'module' })
      }
      if (label === 'typescript' || label === 'javascript') {
        return new Worker(new URL('../../node_modules/monaco-editor/esm/vs/language/typescript/ts.worker.js', import.meta.url), { type: 'module' })
      }
      return new Worker(new URL('../../node_modules/monaco-editor/esm/vs/editor/editor.worker.js', import.meta.url), { type: 'module' })
    },
  }
  // The same surfaces as the rest of the app (see tailwind.config.js).
  monaco.editor.defineTheme('codespectra', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#14181F',
      'editorGutter.background': '#14181F',
      'editor.lineHighlightBorder': '#1C222C',
      'editorLineNumber.foreground': '#8E9AAB',
      'editorLineNumber.activeForeground': '#F3F5F8',
      'editorCursor.foreground': '#8CB8FF',
    },
  })
  loader.config({ monaco })
}
