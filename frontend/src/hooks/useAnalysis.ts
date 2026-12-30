import { useEffect, useState } from 'react'
import { useReviewStore, type FileEntry } from '../store/reviewStore'

/** Run an analysis over the loaded project. Failures are shown by AnalysisShell. */
export function useAnalysis<T>(load: (files: FileEntry[]) => Promise<T>): T | null {
  const files = useReviewStore((s) => s.files)
  const [data, setData] = useState<T | null>(null)
  useEffect(() => {
    let active = true
    load(files).then((result) => { if (active) setData(result) }).catch(() => undefined)
    return () => { active = false }
  }, [files, load])
  return data
}
