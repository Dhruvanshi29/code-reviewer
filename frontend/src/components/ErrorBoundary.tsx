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
        className="m-4 rounded-xl border border-red-900 bg-red-950 p-5 text-red-100"
      >
        <h2 className="text-lg font-semibold">Something went wrong</h2>
        <p className="mt-1 text-sm">{error.message}</p>
        <button
          type="button"
          onClick={this.reset}
          className="mt-3 btn-secondary"
        >
          Try again
        </button>
      </div>
    )
  }
}

export default ErrorBoundary
