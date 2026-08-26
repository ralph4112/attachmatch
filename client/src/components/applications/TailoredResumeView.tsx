import { useEffect, useState } from 'react'
import type { ApplicationDetail } from '../../../../shared/application'
import type { TailoredResume } from '../../../../shared/resume'
import { api, apiUrl } from '../../lib/api'
import { inputCls, labelCls } from '../profile/styles'

interface TailoredResumeViewProps {
  application: ApplicationDetail
  onSaved: (application: ApplicationDetail) => void
}

type EditState = {
  summary: string
  skillsText: string
  bulletsText: string[]
}

function toEditState(resume: TailoredResume): EditState {
  return {
    summary: resume.summary,
    skillsText: resume.skills.join(', '),
    bulletsText: resume.experience.map((exp) => exp.bullets.join('\n')),
  }
}

export default function TailoredResumeView({ application, onSaved }: TailoredResumeViewProps) {
  const resume = application.tailoredResumeJson!
  const [editing, setEditing] = useState(false)
  const [edit, setEdit] = useState<EditState>(() => toEditState(resume))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Re-sync when the resume is replaced (e.g. regeneration) so a later edit
  // never starts from — or clobbers the new content with — stale state.
  useEffect(() => {
    setEdit(toEditState(resume))
    setEditing(false)
    setError(null)
  }, [resume])

  async function handleSave() {
    setSaving(true)
    setError(null)
    const tailoredResumeJson: TailoredResume = {
      summary: edit.summary.trim(),
      skills: edit.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      experience: resume.experience.map((exp, i) => ({
        ...exp,
        bullets: (edit.bulletsText[i] ?? '')
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      })),
      education: resume.education,
      // Not editable here — preserved as-is so a save never drops them.
      projects: resume.projects ?? [],
      certifications: resume.certifications ?? [],
      ...(resume.missingKeywords ? { missingKeywords: resume.missingKeywords } : {}),
    }
    try {
      const data = await api<{ application: ApplicationDetail }>(
        `/api/applications/${application.id}`,
        { method: 'PATCH', body: JSON.stringify({ tailoredResumeJson }) },
      )
      onSaved(data.application)
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save edits')
    } finally {
      setSaving(false)
    }
  }

  function cancelEdit() {
    setEdit(toEditState(resume))
    setEditing(false)
    setError(null)
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-100">Tailored resume</h2>
        {editing ? (
          <div className="flex gap-2">
            <button
              onClick={cancelEdit}
              className="rounded-lg border border-slate-700 px-3 py-1 text-sm text-slate-300 hover:border-slate-500"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg bg-emerald-500 px-3 py-1 text-sm font-medium text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save edits'}
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={() => setEditing(true)}
              className="rounded-lg border border-slate-700 px-3 py-1 text-sm text-slate-300 hover:border-slate-500"
            >
              Edit
            </button>
            <a
              href={apiUrl(`/api/applications/${application.id}/pdf`)}
              className="rounded-lg bg-emerald-500 px-3 py-1 text-sm font-medium text-slate-950 transition hover:bg-emerald-400"
            >
              Download PDF
            </a>
          </div>
        )}
      </div>

      {error && (
        <p className="rounded-lg border border-red-900/60 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Summary</h3>
        {editing ? (
          <textarea
            className={`${inputCls} mt-2 min-h-24`}
            value={edit.summary}
            onChange={(e) => setEdit({ ...edit, summary: e.target.value })}
          />
        ) : (
          <p className="mt-2 text-sm text-slate-300">{resume.summary}</p>
        )}
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Skills</h3>
        {editing ? (
          <label className="mt-2 block">
            <span className={labelCls}>Comma-separated</span>
            <input
              className={inputCls}
              value={edit.skillsText}
              onChange={(e) => setEdit({ ...edit, skillsText: e.target.value })}
            />
          </label>
        ) : (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {resume.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-xs text-slate-300"
              >
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Experience
        </h3>
        <div className="mt-2 space-y-4">
          {resume.experience.map((exp, i) => (
            <div key={i} className="rounded-xl border border-slate-800 p-4">
              <p className="text-sm font-medium text-slate-200">
                {exp.title} · {exp.organization}
              </p>
              <p className="text-xs text-slate-500">
                {exp.startDate} — {exp.endDate}
              </p>
              {editing ? (
                <textarea
                  className={`${inputCls} mt-2 min-h-20`}
                  value={edit.bulletsText[i] ?? ''}
                  onChange={(e) =>
                    setEdit({
                      ...edit,
                      bulletsText: edit.bulletsText.map((b, j) => (j === i ? e.target.value : b)),
                    })
                  }
                />
              ) : (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
                  {exp.bullets.map((bullet, j) => (
                    <li key={j}>{bullet}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>

      {(resume.projects ?? []).length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Projects
          </h3>
          <div className="mt-2 space-y-3">
            {(resume.projects ?? []).map((proj, i) => (
              <div key={i} className="rounded-xl border border-slate-800 p-4">
                <p className="text-sm font-medium text-slate-200">
                  {proj.name}
                  {proj.link && <span className="ml-2 text-xs text-slate-500">{proj.link}</span>}
                </p>
                {proj.technologies.length > 0 && (
                  <p className="mt-0.5 text-xs text-slate-500">{proj.technologies.join(' · ')}</p>
                )}
                <p className="mt-1 text-sm text-slate-300">{proj.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Education</h3>
        <ul className="mt-2 space-y-1 text-sm text-slate-300">
          {resume.education.map((edu, i) => (
            <li key={i}>
              {edu.degree} in {edu.field}, {edu.school} ({edu.startYear}–{edu.endYear})
            </li>
          ))}
        </ul>
      </div>

      {(resume.certifications ?? []).length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Certifications
          </h3>
          <ul className="mt-2 space-y-1 text-sm text-slate-300">
            {(resume.certifications ?? []).map((cert, i) => (
              <li key={i}>
                {cert.name}
                {cert.issuer && ` — ${cert.issuer}`}
                {cert.year && ` (${cert.year})`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
