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
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<ProfileResponse>('/api/profile')
      .then((data) => setInitial(data.profile?.baseResumeJson ?? emptyBaseResume()))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load profile'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <main className="min-h-screen bg-slate-950 px-6 pb-16 pt-24 text-slate-100">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">Your base resume</h1>
          <p className="mt-1 text-sm text-slate-400">
            This is the source of truth the AI tailors from for each application. Keep it
            complete and truthful.
          </p>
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

        {!loading && !error && initial && <ProfileForm initial={initial} />}
      </div>
    </main>
  )
}
