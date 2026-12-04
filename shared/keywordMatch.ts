import type { TailoredResume } from './resume'

/**
 * Deterministic ATS-style keyword matching. We extract content words and
 * two-word phrases from the job description, then measure how many of them
 * appear in the CV. This never trusts the model's self-report —
 * the score shown to the user is computed here.
 */

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
  'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall',
  'can', 'this', 'that', 'these', 'those', 'you', 'your', 'yours', 'we', 'our', 'ours',
  'they', 'their', 'them', 'he', 'she', 'it', 'its', 'his', 'her', 'who', 'whom', 'whose',
  'which', 'what', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few',
  'more', 'most', 'other', 'others', 'some', 'such', 'no', 'nor', 'not', 'only', 'own',
  'same', 'so', 'than', 'too', 'very', 'just', 'about', 'into', 'over', 'after', 'before',
  'between', 'under', 'again', 'further', 'then', 'once', 'here', 'there', 'out', 'up',
  'down', 'off', 'if', 'because', 'until', 'while', 'during', 'through', 'above', 'below',
  'per', 'via', 'etc', 'ie', 'eg', 'also', 'well', 'within', 'across', 'plus', 'including',
  'include', 'includes', 'included', 'work', 'working', 'works', 'worked', 'team', 'teams',
  'role', 'job', 'candidate', 'ideal', 'join', 'help', 'new', 'day', 'every', 'ability',
  'strong', 'excellent', 'good', 'great', 'passionate', 'motivated', 'experience',
  'experienced', 'years', 'year', 'knowledge', 'required', 'requirements', 'responsibilities',
  'qualifications', 'company', 'position', 'opportunity', 'apply', 'application', 'us',
  'looking', 'look', 'like', 'make', 'take', 'get', 'part', 'way', 'ways', 'things',
  // Generic JD verbs — noise as keywords ("build rest", "write unit") though
  // meaningful in phrases a resume would never quote verbatim.
  'build', 'building', 'write', 'writing', 'understand', 'develop', 'developing',
  'development', 'implement', 'implementing', 'create', 'creating', 'maintain',
  'maintaining', 'ensure', 'ensuring', 'support', 'supporting', 'use', 'using',
  'collaborate', 'collaborating', 'contribute', 'contributing', 'participate',
  'learn', 'learning', 'grow', 'growing', 'deliver', 'delivering', 'drive',
  'driving', 'solve', 'solving', 'debug', 'debugging', 'communicate', 'communicating',
  // Marketing adjectives and filler nouns no resume can meaningfully "cover".
  'preferred', 'prefer', 'familiarity', 'familiar', 'solid', 'proven', 'exciting',
  'dynamic', 'innovative', 'closely', 'fast', 'paced', 'skill', 'skills',
  'environment', 'communication',
])

/** Per-class caps so bigrams (harder to match) don't dominate the score. */
const MAX_UNIGRAMS = 25
const MAX_BIGRAMS = 25
const SHORT_SKILLS = new Set(['ai', 'bi', 'c', 'go', 'hr', 'ml', 'qa', 'r', 'ui', 'ux'])

/** Lowercases, drops apostrophes, and turns hyphens into spaces ("cross-functional" → "cross functional"). */
function normalize(text: string): string {
  return text.toLowerCase().replace(/['’]/g, '').replace(/-/g, ' ')
}

/** Splits on punctuation runs — clause boundaries that bigrams must never cross. */
function clausesOf(text: string): string[] {
  return normalize(text).split(/[^\p{L}\p{N}+#. \t]+|\.+(?=\s|$)/u)
}

/** Words of one clause: whitespace-split, edge dots stripped (node.js / .net / c++ survive). */
function wordsOf(clause: string): string[] {
  return clause
    .split(/\s+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean)
}

function isContentWord(word: string): boolean {
  return SHORT_SKILLS.has(word) || (word.length >= 3 && !STOPWORDS.has(word) && !/^\d+$/.test(word))
}

/**
 * Light stemming so inflections match: "collaborate" ≈ "collaborated",
 * "tests" ≈ "test", "building" ≈ "build". Applied identically to both sides.
 */
function stem(word: string): string {
  let w = word
  if (w.length >= 5) {
    if (w.endsWith('ing')) w = w.slice(0, -3)
    else if (w.endsWith('ed')) w = w.slice(0, -2)
    else if (w.endsWith('es')) w = w.slice(0, -2)
    else if (w.endsWith('s')) w = w.slice(0, -1)
    if (w.endsWith('e') && w.length >= 4) w = w.slice(0, -1)
  }
  return w

}

function toNeedle(keyword: string): string {
  return ` ${wordsOf(normalize(keyword)).map(stem).join(' ')} `
}

/**
 * Extracts ranked keywords from a job description: content unigrams plus
 * bigrams of words that are adjacent in the raw text (never across
 * punctuation or stopwords). Returned in original (unstemmed) form for display.
 */
export function extractKeywords(jobDescriptionText: string): string[] {
  const unigrams = new Map<string, number>()
  const bigrams = new Map<string, number>()
  const bump = (map: Map<string, number>, kw: string) => map.set(kw, (map.get(kw) ?? 0) + 1)

  for (const clause of clausesOf(jobDescriptionText)) {
    const words = wordsOf(clause)
    for (let i = 0; i < words.length; i++) {
      if (!isContentWord(words[i])) continue
      bump(unigrams, words[i])
      if (i > 0 && isContentWord(words[i - 1])) bump(bigrams, `${words[i - 1]} ${words[i]}`)
    }
  }

  const byFreqThenLength = (a: [string, number], b: [string, number]) =>
    b[1] - a[1] || b[0].length - a[0].length

  return [
    ...[...bigrams.entries()].sort(byFreqThenLength).slice(0, MAX_BIGRAMS),
    ...[...unigrams.entries()].sort(byFreqThenLength).slice(0, MAX_UNIGRAMS),
  ].map(([kw]) => kw)
}

/** Flattens a CV into normalized searchable text. */
export function resumeToText(resume: TailoredResume): string {
  const parts: string[] = [
    resume.summary,
    ...resume.skills,
    ...resume.experience.flatMap((e) => [e.title, e.organization, ...e.bullets]),
    ...resume.education.flatMap((e) => [e.school, e.degree, e.field]),
    ...(resume.projects ?? []).flatMap((p) => [p.name, p.description, ...p.technologies]),
    ...(resume.certifications ?? []).flatMap((c) => [c.name, c.issuer]),
  ]
  return parts.join('\n')
}

export type KeywordCoverage = {
  /** 0–100: share of JD keywords present in the resume. */
  score: number
  /** JD keywords absent from the resume. */
  missing: string[]
  total: number
}

export function measureCoverage(resumeText: string, jdKeywords: string[]): KeywordCoverage {
  const clauses = clausesOf(resumeText).map((clause) => ` ${wordsOf(clause).map(stem).join(' ')} `)
  const missing = jdKeywords.filter((kw) => {
    const needle = toNeedle(kw)
    return needle === '  ' || !clauses.some((clause) => clause.includes(needle))
  })
  const total = jdKeywords.length
  const score = total === 0 ? 100 : Math.round((100 * (total - missing.length)) / total)
  return { score, missing, total }
}
