import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ApplicationDetail } from '../../../shared/application'
import { api } from '../lib/api'
import { inputCls, labelCls } from '../components/profile/styles'

export default function NewApplication() {
  const [companyName, setCompanyName] = useState('')
  const [roleTitle, setRoleTitle] = useState('')
  const [jobDescriptionText, setJobDescriptionText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (companyName.trim().length === 0) return setError('Company name is required')
    if (roleTitle.trim().length === 0) return setError('Role title is required')
    if (jobDescriptionText.trim().length < 30) {
      setError('Paste the full job description (at least 30 characters)')
      return
    }

    setSubmitting(true)
    try {
      const data = await api<{ application: ApplicationDetail }>('/api/applications', {
        method: 'POST',
        body: JSON.stringify({
          companyName: companyName.trim(),
          roleTitle: roleTitle.trim(),
          jobDescriptionText,
        }),
      })
      navigate(`/applications/${data.application.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create application')
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 pb-16 pt-24 text-slate-100">
      <div className="mx-auto max-w-2xl space-y-6">
        <header>
          <h1 className="text-3xl font-bold tracking-tight">New application</h1>
          <p className="mt-1 text-sm text-slate-400">
            Paste the attachment posting you want your resume tailored to.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={labelCls}>Company</span>
              <input
                className={inputCls}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
                placeholder="Safaricom PLC"
              />
            </label>
            <label className="block">
              <span className={labelCls}>Role title</span>
              <input
                className={inputCls}
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                required
                placeholder="Software Engineering Intern"
              />
            </label>
          </div>

          <label className="block">
            <span className={labelCls}>Job description</span>
            <textarea
              className={`${inputCls} min-h-64 font-mono text-xs`}
              value={jobDescriptionText}
              onChange={(e) => setJobDescriptionText(e.target.value)}
              required
              placeholder="Paste the full posting here — responsibilities, requirements, qualifications…"
            />
          </label>

          {error && (
            <p className="rounded-lg border border-red-900/60 bg-red-950/50 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-emerald-500 px-6 py-2 font-medium text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Creating…' : 'Create application'}
          </button>
        </form>
      </div>
    </main>
  )
}
