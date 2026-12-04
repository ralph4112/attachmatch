import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { ApplicationDetail as ApplicationDetailDto } from '../../../shared/application'
import CoverLetterEditor from '../components/applications/CoverLetterEditor'
import PaywallPanel from '../components/applications/PaywallPanel'
import ProfileSuggestions from '../components/applications/ProfileSuggestions'
import RegeneratePanel from '../components/applications/RegeneratePanel'
import TailoredResumeView from '../components/applications/TailoredResumeView'
import TailorPanel from '../components/applications/TailorPanel'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { getAccess } from '../lib/access'

function scoreColor(score: number): string {
  if (score >= 70) return 'text-accent'
  if (score >= 40) return 'text-amber-800'
  return 'text-red-700'
}

export default function ApplicationDetail() {
  const { id } = useParams<{ id: string }>()
  const { user, refresh } = useAuth()
  const access = getAccess(user)
  const handleSubscribed = useCallback(() => void refresh(), [refresh])
  const [application, setApplication] = useState<ApplicationDetailDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)

    api<{ application: ApplicationDetailDto }>(`/api/applications/${id}`, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setApplication(data.application)
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Failed to load application')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [id])

  if (loading) {
    return (
      <main id="main-content" tabIndex={-1} className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
      </main>
    )
  }

  if (error || !application) {
    return (
      <main id="main-content" tabIndex={-1} className="flex min-h-screen items-center justify-center bg-canvas px-6">
        <div className="text-center space-y-3">
          <p className="text-red-800">{error ?? 'Application not found'}</p>
          <Link to="/applications" className="text-accent hover:underline">
            Back to applications
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main id="main-content" tabIndex={-1} className="min-h-[calc(100svh-4.75rem)] bg-canvas px-4 pb-16 pt-10 text-ink sm:px-6 sm:pt-14">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <Link to="/applications" className="text-sm text-muted hover:text-accent">
            All applications
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{application.roleTitle}</h1>
          <p className="mt-1 text-muted">
            {application.companyName} · created{' '}
            {new Date(application.createdAt).toLocaleDateString()}
          </p>
          <div className="mt-3 flex gap-2 text-xs">
            <span className="rounded-full border border-line-strong bg-panel px-2 py-0.5 text-muted">
              {application.status}
            </span>
          </div>
        </header>

        <details className="rounded-2xl border border-line bg-panel p-6">
          <summary className="cursor-pointer font-semibold text-ink">Job description</summary>
          <pre className="mt-3 whitespace-pre-wrap wrap-anywhere font-sans text-sm text-body">
            {application.jobDescriptionText}
          </pre>
        </details>

        {!application.tailoredResumeJson && !access.hasAccess && (
          <PaywallPanel onSubscribed={handleSubscribed} />
        )}

        {!application.tailoredResumeJson && access.hasAccess && (
          <TailorPanel applicationId={application.id} onTailored={setApplication} />
        )}

        {application.tailoredResumeJson && (
          <>
            {application.matchScore !== null && (
              <section className="rounded-2xl border border-line bg-panel p-6">
                <div className="flex flex-wrap items-center gap-6">
                  <div className="flex shrink-0 items-center gap-4">
                    <div className="text-center">
                      <p
                        className={`font-bold ${scoreColor(application.matchScore)} ${
                          application.tailoredMatchScore !== null ? 'text-2xl' : 'text-4xl'
                        }`}
                      >
                        {Math.round(application.matchScore)}%
                      </p>
                      <p className="text-xs text-muted">
                        {application.tailoredMatchScore !== null ? 'Base CV fit estimate' : 'Match score'}
                      </p>
                    </div>
                    {application.tailoredMatchScore !== null && (
                      <>
                        <div className="text-center">
                          <p
                            className={`text-4xl font-bold ${scoreColor(application.tailoredMatchScore)}`}
                          >
                            {Math.round(application.tailoredMatchScore)}%
                          </p>
                          <p className="text-xs text-muted">Tailored keyword coverage</p>
                        </div>
                      </>
                    )}
                  </div>
                  {application.tailoredResumeJson.missingKeywords &&
                    application.tailoredResumeJson.missingKeywords.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                          {application.tailoredMatchScore !== null ? 'Keywords missing from the tailored CV' : 'Keywords to review'}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {application.tailoredResumeJson.missingKeywords.map((keyword) => (
                            <span
                              key={keyword}
                              className="rounded-full border border-amber-200 bg-amber-50/60 px-2.5 py-0.5 text-xs text-amber-900"
                            >
                              {keyword}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              </section>
            )}

            {access.hasAccess && (
              <RegeneratePanel applicationId={application.id} onRegenerated={setApplication} />
            )}

            {application.profileSuggestionsJson &&
              application.profileSuggestionsJson.length > 0 && (
                <ProfileSuggestions suggestions={application.profileSuggestionsJson} />
              )}

            <TailoredResumeView application={application} onSaved={setApplication} />

            {application.coverLetterText && (
              <CoverLetterEditor application={application} onSaved={setApplication} />
            )}
          </>
        )}
      </div>
    </main>
  )
}
