import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <main id="main-content" tabIndex={-1} className="flex min-h-screen items-center justify-center bg-canvas px-6 text-ink">
      <div className="text-center space-y-4">
        <p className="text-6xl font-bold text-muted">404</p>
        <p className="text-muted">This page doesn't exist.</p>
        <Link to="/" className="inline-block text-accent hover:underline">
          ← Back home
        </Link>
      </div>
    </main>
  )
}
