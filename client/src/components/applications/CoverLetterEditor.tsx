import { useEffect, useState } from 'react'
import type { ApplicationDetail } from '../../../../shared/application'
import { api, apiUrl } from '../../lib/api'

interface CoverLetterEditorProps {
  application: ApplicationDetail
  onSaved: (application: ApplicationDetail) => void
}

export default function CoverLetterEditor({ application, onSaved }: CoverLetterEditorProps) {
  const [text, setText] = useState(application.coverLetterText ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  // Re-sync when the letter is replaced (e.g. regeneration). String equality
  // means our own saves don't retrigger this.
  useEffect(() => {
    setText(application.coverLetterText ?? '')
    setSaved(false)
  }, [application.coverLetterText])

  async function handleSave() {
    setSaving(true)
    setError(null)
    try {
      const data = await api<{ application: ApplicationDetail }>(
        `/api/applications/${application.id}`,
        { method: 'PATCH', body: JSON.stringify({ coverLetterText: text }) },
      )
      onSaved(data.application)
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save cover letter')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-100">Cover letter</h2>
        <div className="flex items-center gap-3">
          {saved && <span className="text-xs text-emerald-400">Saved</span>}
          <button
            onClick={handleSave}
            disabled={saving || text.trim().length === 0}
            className="rounded-lg border border-slate-700 px-3 py-1 text-sm text-slate-300 hover:border-slate-500 disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save cover letter'}
          </button>
          <a
            href={apiUrl(`/api/applications/${application.id}/cover-letter/pdf`)}
            className="rounded-lg bg-emerald-500 px-3 py-1 text-sm font-medium text-slate-950 transition hover:bg-emerald-400"
          >
            Download PDF
          </a>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-900/60 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <textarea
        className="min-h-64 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm leading-relaxed text-slate-200 outline-none focus:border-emerald-400"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setSaved(false)
        }}
      />
    </section>
  )
}
