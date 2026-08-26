import { useEffect, useState } from 'react'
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
  if (score >= 70) return 'text-emerald-400'
  if (score >= 40) return 'text-amber-400'
  return 'text-red-400'
}

export default function ApplicationDetail() {
  const { id } = useParams<{ id: string }>()
  const { user, refresh } = useAuth()
  const access = getAccess(user)
  const [application, setApplication] = useState<ApplicationDetailDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<{ application: ApplicationDetailDto }>(`/api/applications/${id}`)
      .then((data) => setApplication(data.application))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Failed to load application'),
      )
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400" />
      </main>
    )
  }

  if (error || !application) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6">
        <div className="text-center space-y-3">
          <p className="text-red-300">{error ?? 'Application not found'}</p>
          <Link to="/applications" className="text-emerald-400 hover:underline">
            ← Back to applications
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 pb-16 pt-24 text-slate-100">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <Link to="/applications" className="text-sm text-slate-400 hover:text-emerald-400">
            ← Applications
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{application.roleTitle}</h1>
          <p className="mt-1 text-slate-400">
            {application.companyName} · created{' '}
            {new Date(application.createdAt).toLocaleDateString()}
          </p>
          <div className="mt-3 flex gap-2 text-xs">
            <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-400">
              {application.status}
            </span>
          </div>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="font-semibold text-slate-100">Job description</h2>
          <pre className="mt-3 whitespace-pre-wrap font-sans text-sm text-slate-300">
            {application.jobDescriptionText}
          </pre>
        </section>

        {!application.tailoredResumeJson && !access.hasAccess && (
          <PaywallPanel onSubscribed={() => void refresh()} />
        )}

        {!application.tailoredResumeJson && access.hasAccess && (
          <TailorPanel applicationId={application.id} onTailored={setApplication} />
        )}

        {application.tailoredResumeJson && (
          <>
            {application.matchScore !== null && (
              <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                <div className="flex items-center gap-6">
                  <div className="flex shrink-0 items-center gap-4">
                    <div className="text-center">
                      <p
                        className={`font-bold ${scoreColor(application.matchScore)} ${
                          application.tailoredMatchScore !== null ? 'text-2xl' : 'text-4xl'
                        }`}
                      >
                        {Math.round(application.matchScore)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {application.tailoredMatchScore !== null ? 'original match' : 'match score'}
                      </p>
                    </div>
                    {application.tailoredMatchScore !== null && (
                      <>
                        <span className="text-xl text-slate-600">→</span>
                        <div className="text-center">
                          <p
                            className={`text-4xl font-bold ${scoreColor(application.tailoredMatchScore)}`}
                          >
                            {Math.round(application.tailoredMatchScore)}
                          </p>
                          <p className="text-xs text-slate-500">tailored keyword match</p>
                        </div>
                      </>
                    )}
                  </div>
                  {application.tailoredResumeJson.missingKeywords &&
                    application.tailoredResumeJson.missingKeywords.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Missing keywords from your base resume
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {application.tailoredResumeJson.missingKeywords.map((keyword) => (
                            <span
                              key={keyword}
                              className="rounded-full border border-amber-800 bg-amber-950/60 px-2.5 py-0.5 text-xs text-amber-300"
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
