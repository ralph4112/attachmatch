import { useState } from 'react'
import type { ApplicationDetail } from '../../../../shared/application'
import { api } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { getAccess } from '../../lib/access'

interface TailorPanelProps {
  applicationId: number
  onTailored: (application: ApplicationDetail) => void
}

export default function TailorPanel({ applicationId, onTailored }: TailorPanelProps) {
  const { user, refresh } = useAuth()
  const { subscribed, trialAvailable, testing } = getAccess(user)
  const [tailoring, setTailoring] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleTailor() {
    setTailoring(true)
    setError(null)
    try {
      const data = await api<{ application: ApplicationDetail }>(
        `/api/applications/${applicationId}/tailor`,
        { method: 'POST' },
      )
      onTailored(data.application)
      // A trial tailor consumes the trial server-side — sync plan state.
      void refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tailoring failed')
      setTailoring(false)
    }
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center space-y-4">
      {testing ? (
        <p className="text-slate-300">
          <span className="font-semibold text-violet-400">Testing mode</span> — paywall disabled,
          trials are not consumed.
        </p>
      ) : subscribed ? (
        <p className="text-slate-300">Subscription active. Ready when you are.</p>
      ) : trialAvailable ? (
        <p className="text-slate-300">
          You have <span className="font-semibold text-emerald-400">1 free trial</span> — this
          tailor is on us.
        </p>
      ) : null}
      <button
        onClick={handleTailor}
        disabled={tailoring}
        className="rounded-lg bg-emerald-500 px-6 py-2 font-medium text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {tailoring
          ? 'Tailoring with AI… (can take ~30s)'
          : trialAvailable && !subscribed
            ? 'Tailor my resume with AI (free trial)'
            : 'Tailor my resume with AI'}
      </button>
      {tailoring && (
        <div className="flex justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400" />
        </div>
      )}
      {error && (
        <p className="rounded-lg border border-red-900/60 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </section>
  )
}
