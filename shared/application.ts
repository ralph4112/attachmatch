import type { TailoredResume } from './resume'

/** An AI-generated prompt for the applicant: something real they could add to their base profile. */
export type ProfileSuggestion = {
  category: 'certification' | 'project' | 'experience' | 'skill' | 'education' | 'summary'
  suggestion: string
}

export type ApplicationSummary = {
  id: number
  companyName: string
  roleTitle: string
  status: string
  matchScore: number | null
  createdAt: string
}

export type ApplicationDetail = ApplicationSummary & {
  jobDescriptionText: string
  tailoredResumeJson: TailoredResume | null
  coverLetterText: string | null
  /** Measured keyword coverage of the tailored resume (0–100); null for pre-ATS data. */
  tailoredMatchScore: number | null
  /** AI suggestions for strengthening the base profile for this role; null for pre-suggestion data. */
  profileSuggestionsJson: ProfileSuggestion[] | null
}
