import type { ResumeExperience } from '../../../../shared/resume'
import { addBtnCls, inputCls, labelCls, removeBtnCls } from './styles'

/** Form variant of ResumeExperience: bullets as raw textarea text (one per line). */
export type ExperienceForm = Omit<ResumeExperience, 'bullets'> & { bulletsText: string }

interface ExperienceEditorProps {
  items: ExperienceForm[]
  onChange: (items: ExperienceForm[]) => void
}

const emptyEntry = (): ExperienceForm => ({
  title: '',
  organization: '',
  startDate: '',
  endDate: '',
  bulletsText: '',
})

export default function ExperienceEditor({ items, onChange }: ExperienceEditorProps) {
  function update(index: number, patch: Partial<ExperienceForm>) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <div key={index} className="space-y-3 rounded-xl border border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300">Experience #{index + 1}</span>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
              className={removeBtnCls}
            >
              Remove
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={labelCls}>Role / title</span>
              <input
                className={inputCls}
                value={item.title}
                onChange={(e) => update(index, { title: e.target.value })}
                placeholder="IT Support Volunteer"
              />
            </label>
            <label className="block">
              <span className={labelCls}>Organization</span>
              <input
                className={inputCls}
                value={item.organization}
                onChange={(e) => update(index, { organization: e.target.value })}
                placeholder="TechHub Nairobi"
              />
            </label>
            <label className="block">
              <span className={labelCls}>Start</span>
              <input
                className={inputCls}
                value={item.startDate}
                onChange={(e) => update(index, { startDate: e.target.value })}
                placeholder="Jun 2025"
              />
            </label>
            <label className="block">
              <span className={labelCls}>End</span>
              <input
                className={inputCls}
                value={item.endDate}
                onChange={(e) => update(index, { endDate: e.target.value })}
                placeholder="Present"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className={labelCls}>What you did — one bullet per line</span>
              <textarea
                className={`${inputCls} min-h-24`}
                value={item.bulletsText}
                onChange={(e) => update(index, { bulletsText: e.target.value })}
                placeholder={'Resolved 30+ support tickets weekly\nSet up lab PCs and imaged OS installs'}
              />
            </label>
          </div>
        </div>
      ))}

      <button type="button" onClick={() => onChange([...items, emptyEntry()])} className={addBtnCls}>
        + Add experience
      </button>
    </div>
  )
}
