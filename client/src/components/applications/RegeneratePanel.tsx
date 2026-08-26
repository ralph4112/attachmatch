import { useState } from 'react'
import type { ApplicationDetail } from '../../../../shared/application'
import { api } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'

interface RegeneratePanelProps {
  applicationId: number
  onRegenerated: (application: ApplicationDetail) => void
}

export default function RegeneratePanel({ applicationId, onRegenerated }: RegeneratePanelProps) {
  const { refresh } = useAuth()
  const [regenerating, setRegenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleRegenerate() {
    const confirmed = window.confirm(
      'Regenerate from your current profile?\n\nThis replaces the tailored resume, cover letter, match scores, and suggestions — including any manual edits you made.',
    )
    if (!confirmed) return

    setRegenerating(true)
    setError(null)
    try {
      const data = await api<{ application: ApplicationDetail }>(
        `/api/applications/${applicationId}/tailor`,
        { method: 'POST' },
      )
      onRegenerated(data.application)
      // Keep plan state in sync (a regeneration can consume the free trial).
      void refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Regeneration failed')
    } finally {
      setRegenerating(false)
    }
  }

  return (
    <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-slate-200">Not happy with the result?</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
            Regenerate re-runs the AI on your current profile — most useful right after updating
            it. It replaces the tailored resume, cover letter, scores, and suggestions, and any
            manual edits are lost.
          </p>
        </div>
        <button
          onClick={handleRegenerate}
          disabled={regenerating}
          className="shrink-0 rounded-lg border border-slate-600 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {regenerating ? 'Regenerating… (can take ~30s)' : 'Regenerate'}
        </button>
      </div>

      {regenerating && (
        <div className="flex justify-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400" />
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
