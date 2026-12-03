import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ApplicationSummary } from '../../../shared/application'
import { api } from '../lib/api'

export default function Applications() {
  const [applications, setApplications] = useState<ApplicationSummary[]>([])
  const [query, setQuery] = useState('')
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

  const normalizedQuery = query.trim().toLowerCase()
  const visibleApplications = applications.filter((application) =>
    [application.roleTitle, application.companyName].some((value) =>
      value.toLowerCase().includes(normalizedQuery),
    ),
  )

  return (
    <main id="main-content" tabIndex={-1} className="min-h-[calc(100svh-4.75rem)] bg-canvas px-4 pb-16 pt-10 text-ink sm:px-6 sm:pt-14">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">Applications</h1>
            <p className="mt-2 text-muted">Manage your roles, tailored CVs and cover letters.</p>
          </div>
          <Link to="/applications/new" className="button button-primary">
            New application
          </Link>
        </header>

        {loading && (
          <p role="status" className="rounded-2xl border border-line bg-panel p-6 text-muted">
            Loading applications…
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        {!loading && !error && applications.length === 0 && (
          <section className="rounded-2xl border border-line bg-panel px-5 py-12 text-center">
            <h2 className="text-xl font-semibold">No applications yet</h2>
            <p className="mx-auto mt-2 max-w-md text-muted">
              Save a job posting to tailor your CV and cover letter to the role.
            </p>
            <Link to="/profile" className="mt-5 inline-block font-semibold text-accent hover:underline">
              Set up or edit your base CV
            </Link>
          </section>
        )}

        {applications.length > 0 && (
          <div className="space-y-4">
            <label className="block max-w-sm">
              <span className="mb-1 block text-sm font-semibold text-body">Search applications</span>
              <input
                type="search"
                className="w-full rounded-lg border border-line-strong bg-panel px-3 py-2"
                placeholder="Role or company"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            {visibleApplications.length === 0 ? (
              <p role="status" className="rounded-2xl border border-line bg-panel p-6 text-muted">
                No applications match your search.
              </p>
            ) : (
              <ul className="space-y-3">
                {visibleApplications.map((application) => (
                  <li key={application.id}>
                    <Link
                      to={`/applications/${application.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-5 transition hover:border-accent"
                    >
                      <div className="min-w-0 wrap-anywhere">
                        <h2 className="font-semibold text-ink">{application.roleTitle}</h2>
                        <p className="text-sm text-muted">{application.companyName}</p>
                        <p className="mt-2 text-sm text-muted">
                          Created {new Date(application.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        {application.matchScore !== null && (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">
                            {Math.round(application.matchScore)}% base CV match
                          </span>
                        )}
                        <span className="rounded-full bg-canvas px-2.5 py-1 capitalize text-body">
                          {application.status}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
