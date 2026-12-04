import { useEffect, useState } from 'react'
import type { BaseResume } from '../../../shared/resume'
import { emptyBaseResume } from '../../../shared/resume'
import ProfileForm from '../components/profile/ProfileForm'
import { api } from '../lib/api'

interface ProfileResponse {
  profile: { baseResumeJson: BaseResume; updatedAt: string } | null
}

export default function Profile() {
  const [initial, setInitial] = useState<BaseResume | null>(null)
  const [hasSavedProfile, setHasSavedProfile] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<ProfileResponse>('/api/profile')
      .then(({ profile }) => {
        setInitial(profile?.baseResumeJson ?? emptyBaseResume())
        setHasSavedProfile(Boolean(profile))
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load profile'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <main id="main-content" tabIndex={-1} className="min-h-[calc(100svh-4.75rem)] bg-canvas px-4 pb-16 pt-10 text-ink sm:px-6 sm:pt-14">
      <div className="mx-auto max-w-6xl space-y-7">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">Your base CV</h1>
          <p className="mt-1 text-sm text-muted">
            Build a CV you can reuse, check it against a posting, and tailor it when you’re ready.
          </p>
        </header>

        {loading && (
          <div className="flex justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-red-200/60 bg-red-50/50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        {!loading && !error && initial && <ProfileForm initial={initial} hasSavedProfile={hasSavedProfile} />}
      </div>
    </main>
  )
}
