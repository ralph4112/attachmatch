import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
      <div className="text-center space-y-4">
        <p className="text-6xl font-bold text-slate-700">404</p>
        <p className="text-slate-400">This page doesn't exist.</p>
        <Link to="/" className="inline-block text-emerald-400 hover:underline">
          ← Back home
        </Link>
      </div>
    </main>
  )
}
