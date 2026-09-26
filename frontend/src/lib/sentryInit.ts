/**
 * Optional Sentry initialization for the frontend.
 * Activated only when VITE_SENTRY_DSN is set at build time.
 *
 * Install once ready to enable: `npm install @sentry/react`
 * Then call `initSentry()` from `src/main.tsx` before `createRoot`.
 */

export async function initSentry(): Promise<void> {
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined
  if (!dsn) return
  try {
    // Dynamically import so bundles stay lean when Sentry is not used.
    const Sentry = await import(/* @vite-ignore */ '@sentry/react')
    Sentry.init({
      dsn,
      environment: (import.meta.env.MODE as string) || 'production',
      release: (import.meta.env.VITE_APP_VERSION as string) || undefined,
      tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: Number(
        import.meta.env.VITE_SENTRY_REPLAY_ERROR_SAMPLE_RATE ?? 0,
      ),
    })
  } catch (err) {
    // @sentry/react not installed — this is a soft dependency.
    console.info('[sentry] not initialized:', (err as Error).message)
  }
}
