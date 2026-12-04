import type { ReactNode } from 'react'
import type { BaseResume } from '../../../../shared/resume'

function CvSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cv-sheet-section">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

function dateRange(start: string, end: string) {
  return [start, end].filter((date) => date.trim()).join(' – ')
}

export default function CvPreview({ resume, name, email }: {
  resume: BaseResume
  name: string
  email: string
}) {
  const education = resume.education.filter((entry) => entry.school.trim() || entry.degree.trim())
  const experience = resume.experience.filter((entry) => entry.title.trim() || entry.organization.trim())
  const projects = resume.projects.filter((entry) => entry.name.trim())
  const certifications = resume.certifications.filter((entry) => entry.name.trim())
  const links = [email, resume.links.linkedin, resume.links.portfolio].filter(Boolean)
  const hasContent = Boolean(resume.summary || resume.skills.length || education.length ||
    experience.length || projects.length || certifications.length)

  return (
    <article className="cv-sheet" aria-label="CV document">
      <header>
        <h2>{name || 'Your name'}</h2>
        {links.length > 0 && <p>{links.join(' · ')}</p>}
      </header>
      {!hasContent && <p className="cv-sheet-empty">Your CV sections will appear here as you fill them in.</p>}
      {resume.summary && <CvSection title="Summary"><p className="whitespace-pre-line">{resume.summary}</p></CvSection>}
      {resume.skills.length > 0 && <CvSection title="Skills"><p>{resume.skills.join(' · ')}</p></CvSection>}

      {experience.length > 0 && (
        <CvSection title="Experience">
          {experience.map((entry, index) => (
            <div className="cv-sheet-entry" key={index}>
              <strong>{entry.title || entry.organization}</strong>
              <p className="cv-sheet-meta">
                {[entry.title && entry.organization, dateRange(entry.startDate, entry.endDate)].filter(Boolean).join(' · ')}
              </p>
              {entry.bullets.length > 0 && <ul>{entry.bullets.map((bullet, i) => <li key={i}>{bullet}</li>)}</ul>}
            </div>
          ))}
        </CvSection>
      )}

      {projects.length > 0 && (
        <CvSection title="Projects">
          {projects.map((entry, index) => (
            <div className="cv-sheet-entry" key={index}>
              <strong>{entry.name}</strong>
              <p className="cv-sheet-meta">{entry.technologies.join(' · ')}</p>
              {entry.description && <p className="whitespace-pre-line">{entry.description}</p>}
              {entry.link && <p className="cv-sheet-meta">{entry.link}</p>}
            </div>
          ))}
        </CvSection>
      )}

      {education.length > 0 && (
        <CvSection title="Education">
          {education.map((entry, index) => (
            <div className="cv-sheet-entry" key={index}>
              <strong>{[entry.degree, entry.field].filter(Boolean).join(' · ') || entry.school}</strong>
              <p className="cv-sheet-meta">
                {[entry.degree || entry.field ? entry.school : '', dateRange(entry.startYear, entry.endYear)].filter(Boolean).join(' · ')}
              </p>
            </div>
          ))}
        </CvSection>
      )}

      {certifications.length > 0 && (
        <CvSection title="Certifications">
          {certifications.map((entry, index) => (
            <div className="cv-sheet-entry" key={index}>
              <strong>{entry.name}</strong>
              <p className="cv-sheet-meta">{[entry.issuer, entry.year].filter(Boolean).join(' · ')}</p>
            </div>
          ))}
        </CvSection>
      )}
    </article>
  )
}
