import type { ResumeEducation, ResumeExperience } from '../../../shared/resume'

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
}

/**
 * Parses loose resume dates into a comparable rank (higher = more recent).
 * Handles "Present"/"Current", "Jan 2025", "January 2025", "2024-06",
 * "06/2024", bare years ("2024") and "Expected 2027". Unparseable → 0.
 */
function dateRank(value: string): number {
  const v = value.trim().toLowerCase()
  if (v === '' || /present|current|ongoing|now/.test(v)) return Number.POSITIVE_INFINITY

  const monthYear = v.match(/([a-z]+)\.?\s+(\d{4})/)
  if (monthYear) {
    const month = MONTHS[monthYear[1].slice(0, 3)]
    if (month !== undefined) return Date.UTC(Number(monthYear[2]), month)
  }

  const numeric = v.match(/(\d{4})[-/](\d{1,2})/) ?? v.match(/(\d{1,2})[-/](\d{4})/)
  if (numeric) {
    const year = Number(numeric[1].length === 4 ? numeric[1] : numeric[2])
    const month = Number(numeric[1].length === 4 ? numeric[2] : numeric[1])
    if (month >= 1 && month <= 12) return Date.UTC(year, month - 1)
  }

  const year = v.match(/(\d{4})/)
  if (year) return Date.UTC(Number(year[1]), 11, 31)

  return 0
}

/** Most-recent-first by endDate, ties broken by startDate. Stable for equal ranks. */
export function sortExperienceDesc<T extends ResumeExperience>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => dateRank(b.endDate) - dateRank(a.endDate) || dateRank(b.startDate) - dateRank(a.startDate),
  )
}

/** Most-recent-first by endYear (accepts "2026", "Expected 2027", etc.), ties by startYear. */
export function sortEducationDesc<T extends ResumeEducation>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => dateRank(b.endYear) - dateRank(a.endYear) || dateRank(b.startYear) - dateRank(a.startYear),
  )
}
