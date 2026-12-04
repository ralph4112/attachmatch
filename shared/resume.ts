export const CV_IMPORT_MAX_LENGTH = 20_000

// Shared resume shapes used by both the server (validation, Prisma JSON
// columns) and the client (profile form, tailored resume preview).
// Declared as `type` (not `interface`) so they stay assignable to Prisma's
// InputJsonValue without casts.

export type ResumeEducation = {
  school: string
  degree: string
  field: string
  startYear: string
  endYear: string
}

export type ResumeExperience = {
  title: string
  organization: string
  startDate: string
  endDate: string
  bullets: string[]
}

export type ResumeProject = {
  name: string
  description: string
  link: string
  technologies: string[]
}

export type ResumeCertification = {
  name: string
  issuer: string
  year: string
}

export type ResumeLinks = {
  linkedin: string
  portfolio: string
}

export type BaseResume = {
  summary: string
  education: ResumeEducation[]
  experience: ResumeExperience[]
  projects: ResumeProject[]
  certifications: ResumeCertification[]
  skills: string[]
  links: ResumeLinks
}

/** What the AI returns for a tailored resume (match score / cover letter live on the Application model). */
export type TailoredResume = {
  summary: string
  experience: ResumeExperience[]
  skills: string[]
  education: ResumeEducation[]
  /** Optional for backward compatibility with resumes stored before these sections existed. */
  projects?: ResumeProject[]
  certifications?: ResumeCertification[]
  /**
   * Keywords from the job description missing from the base resume.
   * Not part of the rendered resume document — stored inside the JSON column
   * because the Application model has no dedicated column for it.
   */
  missingKeywords?: string[]
}

export function emptyBaseResume(): BaseResume {
  return {
    summary: '',
    education: [],
    experience: [],
    projects: [],
    certifications: [],
    skills: [],
    links: { linkedin: '', portfolio: '' },
  }
}
