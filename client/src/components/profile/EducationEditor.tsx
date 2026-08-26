import type { ResumeEducation } from '../../../../shared/resume'
import { addBtnCls, inputCls, labelCls, removeBtnCls } from './styles'

interface EducationEditorProps {
  items: ResumeEducation[]
  onChange: (items: ResumeEducation[]) => void
}

const emptyEntry = (): ResumeEducation => ({
  school: '',
  degree: '',
  field: '',
  startYear: '',
  endYear: '',
})

export default function EducationEditor({ items, onChange }: EducationEditorProps) {
  function update(index: number, patch: Partial<ResumeEducation>) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <div key={index} className="space-y-3 rounded-xl border border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300">Education #{index + 1}</span>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
              className={removeBtnCls}
            >
              Remove
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className={labelCls}>School / institution</span>
              <input
                className={inputCls}
                value={item.school}
                onChange={(e) => update(index, { school: e.target.value })}
                placeholder="University of Nairobi"
              />
            </label>
            <label className="block">
              <span className={labelCls}>Degree</span>
              <input
                className={inputCls}
                value={item.degree}
                onChange={(e) => update(index, { degree: e.target.value })}
                placeholder="BSc"
              />
            </label>
            <label className="block">
              <span className={labelCls}>Field of study</span>
              <input
                className={inputCls}
                value={item.field}
                onChange={(e) => update(index, { field: e.target.value })}
                placeholder="Computer Science"
              />
            </label>
            <label className="block">
              <span className={labelCls}>Start year</span>
              <input
                className={inputCls}
                value={item.startYear}
                onChange={(e) => update(index, { startYear: e.target.value })}
                placeholder="2023"
              />
            </label>
            <label className="block">
              <span className={labelCls}>End year (or expected)</span>
              <input
                className={inputCls}
                value={item.endYear}
                onChange={(e) => update(index, { endYear: e.target.value })}
                placeholder="2027"
              />
            </label>
          </div>
        </div>
      ))}

      <button type="button" onClick={() => onChange([...items, emptyEntry()])} className={addBtnCls}>
        + Add education
      </button>
    </div>
  )
}
