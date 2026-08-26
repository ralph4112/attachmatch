import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ApplicationSummary } from '../../../shared/application'
import { api } from '../lib/api'

function StatusBadge({ label, tone }: { label: string; tone: 'green' | 'amber' | 'slate' }) {
  const tones = {
    green: 'border-emerald-800 bg-emerald-950/60 text-emerald-300',
    amber: 'border-amber-800 bg-amber-950/60 text-amber-300',
    slate: 'border-slate-700 bg-slate-900 text-slate-400',
  }
  return (
    <span className={`rounded-full border px-2 py-0.5 text-xs ${tones[tone]}`}>{label}</span>
  )
}

export default function Applications() {
  const [applications, setApplications] = useState<ApplicationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<{ applications: ApplicationSummary[] }>('/api/applications')
      .then((data) => setApplications(data.applications))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Failed to load applications'),
      )
      .finally(() => setLoading(false))
  }, [])

  return (
    <main className="min-h-screen bg-slate-950 px-6 pb-16 pt-24 text-slate-100">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Applications</h1>
            <p className="mt-1 text-sm text-slate-400">
              Every role you've tailored a resume for.
            </p>
          </div>
          <Link
            to="/applications/new"
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-emerald-400"
          >
            + New Application
          </Link>
        </header>

        {loading && (
          <div className="flex justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400" />
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-red-900/60 bg-red-950/50 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        {!loading && !error && applications.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-700 py-16 text-center">
            <p className="text-slate-400">No applications yet.</p>
            <p className="mt-1 text-sm text-slate-500">
              Paste a job description and let AI do the tailoring.
            </p>
          </div>
        )}

        <ul className="space-y-3">
          {applications.map((app) => (
            <li key={app.id}>
              <Link
                to={`/applications/${app.id}`}
                className="block rounded-2xl border border-slate-800 bg-slate-900/60 p-5 transition hover:border-slate-600"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-semibold text-slate-100">{app.roleTitle}</h2>
                    <p className="text-sm text-slate-400">{app.companyName}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {app.matchScore !== null && (
                      <StatusBadge label={`${Math.round(app.matchScore)}% match`} tone="green" />
                    )}
                    <StatusBadge label={app.status} tone="slate" />
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Created {new Date(app.createdAt).toLocaleDateString()}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
