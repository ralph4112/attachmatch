import { Link } from 'react-router-dom'
import type { BaseResume } from '../../../../shared/resume'
import { extractKeywords, measureCoverage, resumeToText } from '../../../../shared/keywordMatch'
import { inputCls } from './styles'

const MIN_POSTING_LENGTH = 30

export default function AtsFeedback({ resume, posting, onPostingChange, canTailor }: {
  resume: BaseResume
  posting: string
  onPostingChange: (value: string) => void
  canTailor: boolean
}) {
  const checks = [
    { label: 'Professional summary', done: Boolean(resume.summary), tip: 'Summarise your background and what you bring to the role.' },
    { label: 'Education', done: resume.education.some((entry) => entry.school.trim() && entry.degree.trim()), tip: 'Add your institution and qualification.' },
    { label: 'Relevant skills', done: resume.skills.length > 0, tip: 'List the tools, languages or methods you can use.' },
    {
      label: 'Evidence of your work',
      done: resume.experience.some((entry) => entry.title.trim() && entry.organization.trim() && entry.bullets.length > 0) ||
        resume.projects.some((entry) => entry.name.trim() && entry.description.trim()),
      tip: 'Describe what you did in a role or project and what came out of it.',
    },
  ]
  const completed = checks.filter((check) => check.done).length
  const eligible = posting.trim().length >= MIN_POSTING_LENGTH
  const keywords = eligible ? extractKeywords(posting) : []
  const match = keywords.length > 0 ? measureCoverage(resumeToText(resume), keywords) : null

  return (
    <div className="cv-feedback">
      <div>
        <h2 className="text-lg font-bold">CV checklist</h2>
        <p className="mt-1 text-sm text-muted">{completed} of {checks.length} checks complete</p>
        <progress className="cv-progress" max={checks.length} value={completed} aria-label="CV checklist progress" />
      </div>
      <ul className="space-y-3">
        {checks.map((check) => (
          <li key={check.label} className="cv-check">
            <span className={check.done ? 'cv-check-passed' : 'cv-check-pending'} aria-label={check.done ? 'Complete' : 'To do'}>
              {check.done ? '✓' : '–'}
            </span>
            <div>
              <p className="font-semibold">{check.label}</p>
              {!check.done && <p className="text-sm text-muted">{check.tip}</p>}
            </div>
          </li>
        ))}
      </ul>
      <div className="cv-keywords">
        <label className="block">
          <span className="mb-1 block font-semibold">Compare with a job posting</span>
          <textarea
            className={`${inputCls} min-h-28`}
            placeholder="Paste the responsibilities and requirements"
            value={posting}
            onChange={(event) => onPostingChange(event.target.value)}
            maxLength={20_000}
            aria-describedby="cv-match-hint"
          />
        </label>
        <p id="cv-match-hint" className="text-sm text-muted">Keyword coverage estimates how closely this draft matches the posting.</p>
        {eligible && !match && <p className="text-sm text-muted" role="status">Add more specific requirements to compare keywords.</p>}
        {match && (
          <div className="cv-match-result" role="status">
            <div><strong>{match.score}%</strong> keyword coverage</div>
            {match.missing.length > 0 && (
              <>
                <p className="text-sm text-muted">Missing terms. Include the ones you can support with your experience.</p>
                <ul className="cv-keyword-list" aria-label="Missing keywords">
                  {match.missing.slice(0, 10).map((keyword) => <li key={keyword}>{keyword}</li>)}
                </ul>
              </>
            )}
          </div>
        )}
        {eligible && (canTailor
          ? <Link className="button button-primary" to="/applications/new" state={{ jobDescription: posting.trim() }}>Use this posting</Link>
          : <p className="text-sm text-muted">Save your base CV to tailor it to this posting.</p>)}
      </div>
    </div>
  )
}
