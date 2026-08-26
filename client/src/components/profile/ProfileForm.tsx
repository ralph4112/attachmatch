import { useState } from 'react'
import type { FormEvent } from 'react'
import type { BaseResume, ResumeCertification, ResumeEducation } from '../../../../shared/resume'
import { api } from '../../lib/api'
import EducationEditor from './EducationEditor'
import ExperienceEditor from './ExperienceEditor'
import type { ExperienceForm } from './ExperienceEditor'
import ProjectsEditor from './ProjectsEditor'
import type { ProjectForm } from './ProjectsEditor'
import CertificationsEditor from './CertificationsEditor'
import { inputCls, labelCls, sectionCls } from './styles'

type FormState = {
  summary: string
  education: ResumeEducation[]
  experience: ExperienceForm[]
  projects: ProjectForm[]
  certifications: ResumeCertification[]
  skillsText: string
  linkedin: string
  portfolio: string
}

function toForm(base: BaseResume): FormState {
  return {
    summary: base.summary,
    education: base.education,
    experience: base.experience.map(({ bullets, ...rest }) => ({
      ...rest,
      bulletsText: bullets.join('\n'),
    })),
    projects: (base.projects ?? []).map(({ technologies, ...rest }) => ({
      ...rest,
      technologiesText: technologies.join(', '),
    })),
    certifications: base.certifications ?? [],
    skillsText: base.skills.join(', '),
    linkedin: base.links.linkedin,
    portfolio: base.links.portfolio,
  }
}

function toBaseResume(form: FormState): BaseResume {
  return {
    summary: form.summary.trim(),
    education: form.education,
    experience: form.experience.map(({ bulletsText, ...rest }) => ({
      ...rest,
      bullets: bulletsText
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    })),
    projects: form.projects.map(({ technologiesText, ...rest }) => ({
      ...rest,
      technologies: technologiesText
        .split(',')
        .map((tech) => tech.trim())
        .filter((tech) => tech.length > 0),
    })),
    certifications: form.certifications,
    skills: form.skillsText
      .split(',')
      .map((skill) => skill.trim())
      .filter((skill) => skill.length > 0),
    links: { linkedin: form.linkedin.trim(), portfolio: form.portfolio.trim() },
  }
}

export default function ProfileForm({ initial }: { initial: BaseResume }) {
  const [form, setForm] = useState<FormState>(() => toForm(initial))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<Date | null>(null)

  function patch(partial: Partial<FormState>) {
    setForm((prev) => ({ ...prev, ...partial }))
    setSavedAt(null)
  }

  function validate(): string | null {
    if (form.summary.trim().length === 0) return 'A professional summary is required'

    const partialEducation = form.education.find(
      (edu) =>
        Object.values(edu).some((v) => v.trim().length > 0) &&
        (edu.school.trim().length === 0 || edu.degree.trim().length === 0),
    )
    if (partialEducation)
      return 'Each education entry needs at least a school and a degree (or remove it)'

    const partialExperience = form.experience.find(
      (exp) =>
        [exp.title, exp.organization, exp.startDate, exp.endDate, exp.bulletsText].some(
          (v) => v.trim().length > 0,
        ) &&
        (exp.title.trim().length === 0 || exp.organization.trim().length === 0),
    )
    if (partialExperience)
      return 'Each experience entry needs at least a title and an organization (or remove it)'

    const partialProject = form.projects.find(
      (proj) =>
        [proj.name, proj.description, proj.link, proj.technologiesText].some(
          (v) => v.trim().length > 0,
        ) && proj.name.trim().length === 0,
    )
    if (partialProject) return 'Each project needs at least a name (or remove it)'

    const partialCertification = form.certifications.find(
      (cert) =>
        [cert.name, cert.issuer, cert.year].some((v) => v.trim().length > 0) &&
        cert.name.trim().length === 0,
    )
    if (partialCertification) return 'Each certification needs at least a name (or remove it)'

    return null
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()

    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }

    // Drop entries the user added but never filled in
    const cleaned: FormState = {
      ...form,
      education: form.education.filter((edu) =>
        Object.values(edu).some((v) => v.trim().length > 0),
      ),
      experience: form.experience.filter((exp) =>
        [exp.title, exp.organization, exp.startDate, exp.endDate, exp.bulletsText].some(
          (v) => v.trim().length > 0,
        ),
      ),
      projects: form.projects.filter((proj) =>
        [proj.name, proj.description, proj.link, proj.technologiesText].some(
          (v) => v.trim().length > 0,
        ),
      ),
      certifications: form.certifications.filter((cert) =>
        [cert.name, cert.issuer, cert.year].some((v) => v.trim().length > 0),
      ),
    }

    setSaving(true)
    setError(null)
    try {
      await api('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ baseResumeJson: toBaseResume(cleaned) }),
      })
      setForm(cleaned)
      setSavedAt(new Date())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className={sectionCls}>
        <h2 className="font-semibold text-slate-100">Professional summary</h2>
        <textarea
          className={`${inputCls} min-h-28`}
          value={form.summary}
          onChange={(e) => patch({ summary: e.target.value })}
          placeholder="Third-year Computer Science student at the University of Nairobi with a passion for backend systems…"
        />
      </section>

      <section className={sectionCls}>
        <h2 className="font-semibold text-slate-100">Education</h2>
        <EducationEditor items={form.education} onChange={(education) => patch({ education })} />
      </section>

      <section className={sectionCls}>
        <h2 className="font-semibold text-slate-100">Experience</h2>
        <ExperienceEditor
          items={form.experience}
          onChange={(experience) => patch({ experience })}
        />
      </section>

      <section className={sectionCls}>
        <h2 className="font-semibold text-slate-100">Projects</h2>
        <p className="text-sm text-slate-400">
          Personal, coursework, or open-source projects — anything that shows your skills in action.
        </p>
        <ProjectsEditor items={form.projects} onChange={(projects) => patch({ projects })} />
      </section>

      <section className={sectionCls}>
        <h2 className="font-semibold text-slate-100">Certifications</h2>
        <CertificationsEditor
          items={form.certifications}
          onChange={(certifications) => patch({ certifications })}
        />
      </section>

      <section className={sectionCls}>
        <h2 className="font-semibold text-slate-100">Skills</h2>
        <label className="block">
          <span className={labelCls}>Comma-separated</span>
          <input
            className={inputCls}
            value={form.skillsText}
            onChange={(e) => patch({ skillsText: e.target.value })}
            placeholder="Python, React, PostgreSQL, Excel, Customer service"
          />
        </label>
      </section>

      <section className={sectionCls}>
        <h2 className="font-semibold text-slate-100">Links</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={labelCls}>LinkedIn</span>
            <input
              className={inputCls}
              value={form.linkedin}
              onChange={(e) => patch({ linkedin: e.target.value })}
              placeholder="https://linkedin.com/in/…"
            />
          </label>
          <label className="block">
            <span className={labelCls}>Portfolio / GitHub</span>
            <input
              className={inputCls}
              value={form.portfolio}
              onChange={(e) => patch({ portfolio: e.target.value })}
              placeholder="https://github.com/…"
            />
          </label>
        </div>
      </section>

      {error && (
        <p className="rounded-lg border border-red-900/60 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-emerald-500 px-6 py-2 font-medium text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save profile'}
        </button>
        {savedAt && (
          <span className="text-sm text-emerald-400">
            Saved at {savedAt.toLocaleTimeString()}
          </span>
        )}
      </div>
    </form>
  )
}
