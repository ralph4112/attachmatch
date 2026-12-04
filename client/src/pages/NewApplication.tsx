import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { ApplicationDetail } from '../../../shared/application'
import { api } from '../lib/api'
import { inputCls, labelCls } from '../components/profile/styles'

export default function NewApplication() {
  const [companyName, setCompanyName] = useState('')
  const [roleTitle, setRoleTitle] = useState('')
  const { state } = useLocation()
  const [jobDescriptionText, setJobDescriptionText] = useState(
    typeof state?.jobDescription === 'string' ? state.jobDescription : '',
  )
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
    <main id="main-content" tabIndex={-1} className="min-h-[calc(100svh-4.75rem)] bg-canvas px-4 pb-16 pt-10 text-ink sm:px-6 sm:pt-14">
      <div className="mx-auto max-w-2xl space-y-6">
        <header>
          <Link to="/applications" className="mb-3 inline-block text-sm font-semibold text-accent hover:underline">All applications</Link>
          <h1 className="text-3xl font-bold tracking-tight">New application</h1>
          <p className="mt-1 text-sm text-muted">
            Add the role details and the full posting so AttachMatch can tailor your CV.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-line bg-panel p-6"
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
              className={`${inputCls} min-h-48`}
              aria-describedby="job-description-hint"
              value={jobDescriptionText}
              onChange={(e) => setJobDescriptionText(e.target.value)}
              required
              placeholder="Paste the responsibilities, requirements and qualifications here."
            />
            <span id="job-description-hint" className="mt-1 block text-sm text-muted">At least 30 characters</span>
          </label>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200/60 bg-red-50/50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-accent px-6 py-2 font-medium text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Creating…' : 'Save and continue'}
          </button>
        </form>
      </div>
    </main>
  )
}
