import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function Home() {
  const { user } = useAuth()

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
      <div className="max-w-lg text-center space-y-6">
        <h1 className="text-5xl font-bold tracking-tight">
          Attach<span className="text-emerald-400">Match</span>
        </h1>
        <p className="text-slate-400">
          Paste an attachment posting and get a resume tailored to that exact
          role — with a match score, missing keywords and a cover letter. Your
          first tailor is free; then it's KES 2,600/month via M-Pesa.
        </p>

        {user ? (
          <div className="space-y-4">
            <p className="text-slate-300">
              Karibu, <span className="font-medium text-emerald-400">{user.name}</span>
            </p>
            <div className="flex items-center justify-center gap-3">
              <Link
                to="/applications"
                className="rounded-lg bg-emerald-500 px-5 py-2 font-medium text-slate-950 transition hover:bg-emerald-400"
              >
                My applications →
              </Link>
              <Link
                to="/profile"
                className="rounded-lg border border-slate-700 px-5 py-2 font-medium text-slate-200 transition hover:border-slate-500"
              >
                Base resume
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-3">
            <Link
              to="/signup"
              className="rounded-lg bg-emerald-500 px-5 py-2 font-medium text-slate-950 transition hover:bg-emerald-400"
            >
              Get started
            </Link>
            <Link
              to="/login"
              className="rounded-lg border border-slate-700 px-5 py-2 font-medium text-slate-200 transition hover:border-slate-500"
            >
              Log in
            </Link>
          </div>
        )}
      </div>
    </main>
  )
}
