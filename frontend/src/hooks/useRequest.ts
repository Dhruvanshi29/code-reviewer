import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../lib/errors'
import { useReviewStore, type FileEntry } from '../store/reviewStore'

export interface Request<A extends unknown[], T> {
  data: T | null
  busy: boolean
  error: string | null
  run: (...args: A) => void
  /** Repeat the last call with the same input. */
  retry: () => void
}

/** One server call with its loading and error state. `load` must be stable. */
export function useRequest<A extends unknown[], T>(load: (...args: A) => Promise<T>): Request<A, T> {
  const [state, setState] = useState<{ data: T | null; busy: boolean; error: string | null }>({ data: null, busy: false, error: null })
  const last = useRef<A | null>(null)
  /** Only the newest call may write its answer. */
  const latest = useRef(0)

  const run = useCallback((...args: A) => {
    last.current = args
    const id = ++latest.current
    setState({ data: null, busy: true, error: null })
    load(...args).then(
      (data) => { if (id === latest.current) setState({ data, busy: false, error: null }) },
      (error: unknown) => { if (id === latest.current) setState({ data: null, busy: false, error: getErrorMessage(error) }) },
    )
  }, [load])
  const retry = useCallback(() => { if (last.current) run(...last.current) }, [run])

  useEffect(() => () => { latest.current = -1 }, [])
  return { ...state, run, retry }
}

/** Runs an analysis of the loaded project as soon as the page opens. */
export function useAnalysis<T>(load: (files: FileEntry[]) => Promise<T>): Request<[FileEntry[]], T> {
  const files = useReviewStore((s) => s.files)
  const request = useRequest(load)
  const { run } = request
  useEffect(() => { run(files) }, [files, run])
  return request
}
