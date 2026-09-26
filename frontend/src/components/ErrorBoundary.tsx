import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback?: (error: Error, reset: () => void) => ReactNode
  onError?: (error: Error, info: ErrorInfo) => void
}

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    this.props.onError?.(error, info)
    if (import.meta.env.DEV) {
      // Surface unexpected render errors in dev so they don't get lost.
      console.error('[ErrorBoundary]', error, info)
    }
  }

  reset = (): void => this.setState({ error: null })

  render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children
    if (this.props.fallback) return this.props.fallback(error, this.reset)
    return (
      <div
        role="alert"
        aria-live="assertive"
        className="m-4 rounded-md border border-red-500/40 bg-red-950/40 p-4 text-red-100"
      >
        <h2 className="text-lg font-semibold">Something went wrong</h2>
        <p className="mt-1 text-sm opacity-80">{error.message}</p>
        <button
          type="button"
          onClick={this.reset}
          className="mt-3 rounded bg-red-500 px-3 py-1 text-sm font-medium text-white hover:bg-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
        >
          Try again
        </button>
      </div>
    )
  }
}

export default ErrorBoundary
