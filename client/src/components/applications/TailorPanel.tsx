import { useState } from 'react'
import { Link } from 'react-router-dom'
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
    <section className="rounded-2xl border border-line bg-panel p-6 space-y-4">
      <h2 className="text-xl font-semibold text-ink">Tailor your CV</h2>
      <p className="text-body">
        AttachMatch uses your <Link to="/profile" className="font-medium text-accent underline">base CV</Link> to draft a CV and cover letter for this role.
      </p>
      {testing ? (
        <p className="text-body">
          <span className="font-semibold text-violet-800">Testing mode</span> — paywall disabled,
          trials are not consumed.
        </p>
      ) : subscribed ? (
        <p className="text-body">Subscription active. Ready when you are.</p>
      ) : trialAvailable ? (
        <p className="text-body">
          You have <span className="font-semibold text-accent">1 free trial</span> — you can tailor this CV for free.
        </p>
      ) : null}
      <button
        onClick={handleTailor}
        disabled={tailoring}
        className="rounded-lg bg-accent px-6 py-2 font-medium text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {tailoring
          ? 'Tailoring with AI… (can take ~30s)'
          : trialAvailable && !subscribed
            ? 'Tailor my CV for free'
            : 'Tailor my CV'}
      </button>
      {tailoring && (
        <div className="flex justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-red-200/60 bg-red-50/50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
    </section>
  )
}
