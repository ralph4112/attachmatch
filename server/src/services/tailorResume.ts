import { GoogleGenAI } from '@google/genai'
import type { BaseResume, TailoredResume } from '../../../shared/resume'
import type { ProfileSuggestion } from '../../../shared/application'
import { parseTailoredResume, parseProfileSuggestions } from '../lib/validateResume'
import { sortEducationDesc, sortExperienceDesc } from '../lib/sortResume'
import { extractKeywords, measureCoverage, resumeToText } from '../lib/keywordMatch'
import type { KeywordCoverage } from '../lib/keywordMatch'

/** The full result of one tailoring run (first pass + optional refinement). */
export type TailorResult = {
  tailoredResume: TailoredResume
  /** The model's assessment of how the ORIGINAL base resume fits the JD (0–100). */
  matchScore: number
  /** Measured keyword coverage of the TAILORED resume (0–100), computed server-side. */
  tailoredMatchScore: number
  /** JD keywords still missing after tailoring (measured server-side). */
  missingKeywords: string[]
  coverLetterText: string
  /** Truthful additions the applicant could make to their base profile for this role. */
  profileSuggestions: ProfileSuggestion[]
}

/** What the model returns — before we measure real keyword coverage. */
type AiTailorPayload = Omit<TailorResult, 'tailoredMatchScore'>

export class TailorError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TailorError'
  }
}

const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.8-flash'

/** Coverage target for the tailored resume; below this we run one refinement pass. */
const TARGET_COVERAGE = 85

let client: GoogleGenAI | null = null

function getClient(): GoogleGenAI {
  const key = process.env.GEMINI_API_KEY
  if (!key || key.includes('...')) {
    throw new TailorError('GEMINI_API_KEY is not configured on the server')
  }
  client ??= new GoogleGenAI({ apiKey: key })
  return client
}

// The interface is defined first (shared/resume.ts TailoredResume + TailorResult
// above) — this prompt literally shows the model that shape and demands it back.
function buildPrompt(baseResume: BaseResume, jobDescriptionText: string): string {
  return `You are an expert resume writer helping a Kenyan student tailor their resume for a specific attachment/internship posting.

BASE RESUME (JSON):
${JSON.stringify(baseResume, null, 2)}

JOB DESCRIPTION:
"""
${jobDescriptionText}
"""

RULES:
1. Rewrite the summary and experience bullets to emphasize what is relevant to this job description.
2. NEVER invent experience, employers, degrees, dates, or skills the student does not have. Only rephrase, reorder, and re-emphasize what already exists in the base resume.
3. ATS keyword optimization: mirror the job description's exact terminology wherever the student's real background supports it (e.g. if the JD says "stakeholder engagement" and the student has genuine client-facing experience, use that exact phrase). The goal is at least ${TARGET_COVERAGE}% of the job description's keywords appearing in the tailored resume — achieved through truthful rephrasing only, never fabrication or keyword stuffing.
4. Reorder the skills list so skills mentioned in, or clearly relevant to, the job description come first, using the job description's exact naming where the student genuinely has the skill. Do not add new skills.
5. Keep education entries factually unchanged.
6. Include the student's real projects and certifications, ordered by relevance to this job. You may rephrase a project's description to emphasize technologies the job description asks for — but NEVER invent projects, certifications, issuers, or links.
7. Order experience and education strictly reverse-chronologically — most recent first.
8. Score how well the ORIGINAL base resume matches the job description, from 0 to 100, as "matchScore".
9. List important keywords from the job description that are missing from the base resume, as "missingKeywords".
10. Write a warm, professional cover letter of 3-4 short paragraphs as "coverLetterText". Body paragraphs ONLY — no addresses, date, salutation, or sign-off, because the app wraps the letter in a formal business format. Plain text, no markdown.
11. Suggest 3-5 concrete additions the student could TRUTHFULLY make to their base profile to better match this role, as "profileSuggestions". Rules for every suggestion:
- It MUST begin with "If you have", "If you've", or "If your" — it asks the student to RECORD something they plausibly already have or did but didn't write down. NEVER start with "Learn", "Gain", "Add", or "Build" — never tell them to acquire or fabricate something they don't already have.
- Good examples: "If you have an AWS Cloud Practitioner or similar cloud certification, add it — this role emphasizes cloud services"; "If you've built a personal project using REST APIs, add it with a link".
- ALWAYS include at least one "summary" suggestion when the base summary is short, generic, or omits a strength this job description emphasizes — e.g. "If you have experience building REST APIs, say so in your professional summary — it's the first thing recruiters read for this role".

Respond with ONLY a JSON object — no markdown fences, no commentary — matching this exact shape:

{
  "tailoredResume": {
    "summary": string,
    "experience": [{ "title": string, "organization": string, "startDate": string, "endDate": string, "bullets": string[] }],
    "skills": string[],
    "education": [{ "school": string, "degree": string, "field": string, "startYear": string, "endYear": string }],
    "projects": [{ "name": string, "description": string, "link": string, "technologies": string[] }],
    "certifications": [{ "name": string, "issuer": string, "year": string }]
  },
  "matchScore": number,
  "missingKeywords": string[],
  "coverLetterText": string,
  "profileSuggestions": [{ "category": "certification" | "project" | "experience" | "skill" | "education" | "summary", "suggestion": string }]
}`
}

/** Second-pass prompt: push keyword coverage to the target without breaking the truthfulness rules. */
function buildRefinePrompt(
  baseResume: BaseResume,
  jobDescriptionText: string,
  firstPass: AiTailorPayload,
  coverage: KeywordCoverage,
): string {
  return `You are revising a tailored resume to improve its keyword match with a job description.

BASE RESUME (JSON):
${JSON.stringify(baseResume, null, 2)}

JOB DESCRIPTION:
"""
${jobDescriptionText}
"""

CURRENT TAILORED RESUME (JSON):
${JSON.stringify(firstPass.tailoredResume, null, 2)}

The current tailored resume covers ${coverage.score}% of the job description's keywords. These keywords are still missing:
${coverage.missing.join(', ')}

Revise it to reach at least ${TARGET_COVERAGE}% keyword coverage, obeying these rules ABSOLUTELY:
1. NEVER invent experience, employers, degrees, dates, or skills. Only incorporate a missing keyword when it is genuinely supported by the student's existing background — typically by rephrasing the existing summary or bullets with the job description's exact terminology.
2. If a keyword cannot be truthfully included, leave it out. Honesty outranks coverage.
3. Keep reverse-chronological order. Keep education factually unchanged. Keep the skills list truthful. Never invent projects or certifications.
4. Keep "matchScore" as the ORIGINAL base resume's score — do not raise it.
5. You may lightly update the cover letter to mirror improved phrasing. Body paragraphs only, no salutation or sign-off.
6. Refresh "profileSuggestions" if your revisions change what the student should add to their profile.

Respond with ONLY a JSON object — no markdown fences, no commentary — matching this exact shape:

{
  "tailoredResume": {
    "summary": string,
    "experience": [{ "title": string, "organization": string, "startDate": string, "endDate": string, "bullets": string[] }],
    "skills": string[],
    "education": [{ "school": string, "degree": string, "field": string, "startYear": string, "endYear": string }],
    "projects": [{ "name": string, "description": string, "link": string, "technologies": string[] }],
    "certifications": [{ "name": string, "issuer": string, "year": string }]
  },
  "matchScore": number,
  "missingKeywords": string[],
  "coverLetterText": string,
  "profileSuggestions": [{ "category": "certification" | "project" | "experience" | "skill" | "education" | "summary", "suggestion": string }]
}`
}

async function callModel(prompt: string): Promise<string> {
  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      // Ask the API for strict JSON; we still parse defensively below.
      responseMimeType: 'application/json',
      httpOptions: { timeout: 30_000 },
      maxOutputTokens: 4096,
    },
  })
  return response.text ?? ''
}

/** Strips markdown fences / surrounding prose, then JSON.parses. Throws TailorError. */
function extractJson(text: string): unknown {
  let cleaned = text.trim()

  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fenced?.[1]) {
    cleaned = fenced[1].trim()
  } else {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start !== -1 && end > start) cleaned = cleaned.slice(start, end + 1)
  }

  try {
    return JSON.parse(cleaned)
  } catch {
    throw new TailorError('Gemini returned malformed JSON')
  }
}

/** Validates the parsed response against the expected shape. Throws TailorError. */
function validateResult(parsed: unknown): AiTailorPayload {
  if (parsed === null || typeof parsed !== 'object') {
    throw new TailorError('Gemini response was not a JSON object')
  }
  const r = parsed as Record<string, unknown>

  const tailoredResume = parseTailoredResume(r.tailoredResume)
  if (typeof tailoredResume === 'string') {
    throw new TailorError(`Gemini response failed validation: ${tailoredResume}`)
  }

  if (typeof r.matchScore !== 'number' || Number.isNaN(r.matchScore)) {
    throw new TailorError('Gemini response failed validation: matchScore must be a number')
  }
  const matchScore = Math.min(100, Math.max(0, r.matchScore))

  if (!Array.isArray(r.missingKeywords) || !r.missingKeywords.every((k) => typeof k === 'string')) {
    throw new TailorError('Gemini response failed validation: missingKeywords must be a string array')
  }

  if (typeof r.coverLetterText !== 'string' || r.coverLetterText.trim().length === 0) {
    throw new TailorError('Gemini response failed validation: coverLetterText must be a non-empty string')
  }

  return {
    tailoredResume: {
      ...tailoredResume,
      // Enforce the reverse-chronological contract deterministically —
      // the model is asked for it, but we don't trust it to comply.
      experience: sortExperienceDesc(tailoredResume.experience),
      education: sortEducationDesc(tailoredResume.education),
    },
    matchScore,
    missingKeywords: r.missingKeywords,
    coverLetterText: r.coverLetterText.trim(),
    profileSuggestions: parseProfileSuggestions(r.profileSuggestions),
  }
}

export async function tailorResume(
  baseResume: BaseResume,
  jobDescriptionText: string,
): Promise<TailorResult> {
  const jdKeywords = extractKeywords(jobDescriptionText)

  let best = validateResult(extractJson(await callModel(buildPrompt(baseResume, jobDescriptionText))))
  let bestCoverage = measureCoverage(resumeToText(best.tailoredResume), jdKeywords)

  // Below target? One refinement pass with the measured missing keywords —
  // then keep whichever version genuinely scores higher.
  if (bestCoverage.score < TARGET_COVERAGE && jdKeywords.length > 0) {
    try {
      const refined = validateResult(
        extractJson(
          await callModel(buildRefinePrompt(baseResume, jobDescriptionText, best, bestCoverage)),
        ),
      )
      const refinedCoverage = measureCoverage(resumeToText(refined.tailoredResume), jdKeywords)
      if (refinedCoverage.score > bestCoverage.score) {
        best = refined
        bestCoverage = refinedCoverage
      }
    } catch (err) {
      // Refinement is best-effort — the valid first pass still stands.
      console.warn('Tailor refinement failed', { error: err instanceof Error ? err.name : 'UnknownError' })
    }
  }

  return {
    tailoredResume: best.tailoredResume,
    matchScore: best.matchScore,
    tailoredMatchScore: bestCoverage.score,
    // Measured missing keywords, not the model's self-report — consistent
    // with the score the user sees. Capped for display.
    missingKeywords: bestCoverage.missing.slice(0, 15),
    coverLetterText: best.coverLetterText,
    profileSuggestions: best.profileSuggestions,
  }
}
