import type {
  BaseResume,
  ResumeCertification,
  ResumeEducation,
  ResumeExperience,
  ResumeProject,
  TailoredResume,
} from '../../../shared/resume'
import type { ProfileSuggestion } from '../../../shared/application'

function isString(v: unknown): v is string {
  return typeof v === 'string'
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every(isString)
}

export function asRecord(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null
}

function isEducation(v: unknown): v is ResumeEducation {
  const r = asRecord(v)
  return (
    r !== null &&
    isString(r.school) &&
    isString(r.degree) &&
    isString(r.field) &&
    isString(r.startYear) &&
    isString(r.endYear)
  )
}

function isExperience(v: unknown): v is ResumeExperience {
  const r = asRecord(v)
  return (
    r !== null &&
    isString(r.title) &&
    isString(r.organization) &&
    isString(r.startDate) &&
    isString(r.endDate) &&
    isStringArray(r.bullets)
  )
}

function isProject(v: unknown): v is ResumeProject {
  const r = asRecord(v)
  return (
    r !== null &&
    isString(r.name) &&
    isString(r.description) &&
    isString(r.link) &&
    isStringArray(r.technologies)
  )
}

function isCertification(v: unknown): v is ResumeCertification {
  const r = asRecord(v)
  return r !== null && isString(r.name) && isString(r.issuer) && isString(r.year)
}

const SUGGESTION_CATEGORIES = new Set([
  'certification',
  'project',
  'experience',
  'skill',
  'education',
  'summary',
])

/**
 * Lenient parser: suggestions are a nice-to-have — malformed entries are
 * dropped rather than failing the whole tailor. Caps at 6.
 */
export function parseProfileSuggestions(input: unknown): ProfileSuggestion[] {
  if (!Array.isArray(input)) return []
  return input
    .map(asRecord)
    .filter(
      (r): r is Record<string, unknown> =>
        r !== null &&
        isString(r.category) &&
        SUGGESTION_CATEGORIES.has(r.category) &&
        isString(r.suggestion) &&
        r.suggestion.trim().length > 0,
    )
    .slice(0, 6)
    .map((r) => ({
      category: r.category as ProfileSuggestion['category'],
      suggestion: (r.suggestion as string).trim(),
    }))
}

/** Returns the resume narrowed to BaseResume, or an error message string. */
export function parseBaseResume(input: unknown): BaseResume | string {
  const r = asRecord(input)
  if (!r) return 'baseResumeJson must be an object'

  if (!isString(r.summary)) return 'summary must be a string'
  if (!Array.isArray(r.education) || !r.education.every(isEducation))
    return 'education must be an array of { school, degree, field, startYear, endYear }'
  if (!Array.isArray(r.experience) || !r.experience.every(isExperience))
    return 'experience must be an array of { title, organization, startDate, endDate, bullets[] }'
  if (!isStringArray(r.skills)) return 'skills must be an array of strings'

  // Optional sections — default to empty for profiles saved before they existed.
  if (r.projects !== undefined && (!Array.isArray(r.projects) || !r.projects.every(isProject)))
    return 'projects must be an array of { name, description, link, technologies[] }'
  if (
    r.certifications !== undefined &&
    (!Array.isArray(r.certifications) || !r.certifications.every(isCertification))
  )
    return 'certifications must be an array of { name, issuer, year }'

  const links = asRecord(r.links)
  if (!links || !isString(links.linkedin) || !isString(links.portfolio))
    return 'links must be an object { linkedin, portfolio }'

  return {
    summary: r.summary,
    education: r.education,
    experience: r.experience,
    projects: Array.isArray(r.projects) ? r.projects : [],
    certifications: Array.isArray(r.certifications) ? r.certifications : [],
    skills: r.skills,
    links: { linkedin: links.linkedin, portfolio: links.portfolio },
  }
}

/** Returns the resume narrowed to TailoredResume, or an error message string. */
export function parseTailoredResume(input: unknown): TailoredResume | string {
  const r = asRecord(input)
  if (!r) return 'tailoredResumeJson must be an object'

  if (!isString(r.summary)) return 'summary must be a string'
  if (!Array.isArray(r.experience) || !r.experience.every(isExperience))
    return 'experience must be an array of { title, organization, startDate, endDate, bullets[] }'
  if (!isStringArray(r.skills)) return 'skills must be an array of strings'
  if (!Array.isArray(r.education) || !r.education.every(isEducation))
    return 'education must be an array of { school, degree, field, startYear, endYear }'
  if (r.missingKeywords !== undefined && !isStringArray(r.missingKeywords))
    return 'missingKeywords must be an array of strings'
  if (r.projects !== undefined && (!Array.isArray(r.projects) || !r.projects.every(isProject)))
    return 'projects must be an array of { name, description, link, technologies[] }'
  if (
    r.certifications !== undefined &&
    (!Array.isArray(r.certifications) || !r.certifications.every(isCertification))
  )
    return 'certifications must be an array of { name, issuer, year }'

  return {
    summary: r.summary,
    experience: r.experience,
    skills: r.skills,
    education: r.education,
    projects: Array.isArray(r.projects) ? r.projects : [],
    certifications: Array.isArray(r.certifications) ? r.certifications : [],
    ...(Array.isArray(r.missingKeywords) ? { missingKeywords: r.missingKeywords } : {}),
  }
}
