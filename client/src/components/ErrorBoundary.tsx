import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-canvas px-6 text-ink">
          <div className="text-center space-y-4">
            <h1 className="text-2xl font-semibold">Something went wrong</h1>
            <p className="text-sm text-muted">
              An unexpected error occurred. Your data is safe — try reloading.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="rounded-lg bg-accent px-5 py-2 font-medium text-white transition hover:bg-accent-hover"
            >
              Reload page
            </button>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}
