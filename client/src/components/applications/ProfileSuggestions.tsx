import { Link } from 'react-router-dom'
import type { ProfileSuggestion } from '../../../../shared/application'

const CATEGORY_STYLE: Record<ProfileSuggestion['category'], { label: string; cls: string }> = {
  certification: {
    label: 'Certification',
    cls: 'border-sky-800 bg-sky-950/60 text-sky-300',
  },
  project: {
    label: 'Project',
    cls: 'border-violet-800 bg-violet-950/60 text-violet-300',
  },
  experience: {
    label: 'Experience',
    cls: 'border-emerald-800 bg-emerald-950/60 text-emerald-300',
  },
  skill: {
    label: 'Skill',
    cls: 'border-amber-800 bg-amber-950/60 text-amber-300',
  },
  education: {
    label: 'Education',
    cls: 'border-slate-700 bg-slate-900 text-slate-400',
  },
  summary: {
    label: 'Summary',
    cls: 'border-rose-800 bg-rose-950/60 text-rose-300',
  },
}

export default function ProfileSuggestions({
  suggestions,
}: {
  suggestions: ProfileSuggestion[]
}) {
  if (suggestions.length === 0) return null

  return (
    <section className="rounded-2xl border border-sky-900/50 bg-sky-950/20 p-6 space-y-4">
      <div>
        <h2 className="font-semibold text-slate-100">Strengthen your base resume</h2>
        <p className="mt-1 text-sm text-slate-400">
          To match this role even better, consider adding these to your profile — only what
          genuinely applies to you — then re-tailor.
        </p>
      </div>

      <ul className="space-y-2.5">
        {suggestions.map((s, i) => {
          const style = CATEGORY_STYLE[s.category] ?? CATEGORY_STYLE.skill
          return (
            <li key={i} className="flex items-start gap-3 text-sm">
              <span
                className={`mt-0.5 shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${style.cls}`}
              >
                {style.label}
              </span>
              <span className="text-slate-300">{s.suggestion}</span>
            </li>
          )
        })}
      </ul>

      <Link
        to="/profile"
        className="inline-block rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-sky-400"
      >
        Update your profile
      </Link>
    </section>
  )
}
