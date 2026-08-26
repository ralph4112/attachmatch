import type { ResumeProject } from '../../../../shared/resume'
import { addBtnCls, inputCls, labelCls, removeBtnCls } from './styles'

/** Form variant of ResumeProject: technologies as comma-separated text. */
export type ProjectForm = Omit<ResumeProject, 'technologies'> & { technologiesText: string }

interface ProjectsEditorProps {
  items: ProjectForm[]
  onChange: (items: ProjectForm[]) => void
}

const emptyEntry = (): ProjectForm => ({
  name: '',
  description: '',
  link: '',
  technologiesText: '',
})

export default function ProjectsEditor({ items, onChange }: ProjectsEditorProps) {
  function update(index: number, patch: Partial<ProjectForm>) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <div key={index} className="space-y-3 rounded-xl border border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300">Project #{index + 1}</span>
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
              <span className={labelCls}>Project name</span>
              <input
                className={inputCls}
                value={item.name}
                onChange={(e) => update(index, { name: e.target.value })}
                placeholder="M-Pesa Budget Tracker"
              />
            </label>
            <label className="block">
              <span className={labelCls}>Link (GitHub, demo…)</span>
              <input
                className={inputCls}
                value={item.link}
                onChange={(e) => update(index, { link: e.target.value })}
                placeholder="https://github.com/…"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className={labelCls}>Technologies — comma-separated</span>
              <input
                className={inputCls}
                value={item.technologiesText}
                onChange={(e) => update(index, { technologiesText: e.target.value })}
                placeholder="React, Node.js, PostgreSQL"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className={labelCls}>What it does and what you built</span>
              <textarea
                className={`${inputCls} min-h-20`}
                value={item.description}
                onChange={(e) => update(index, { description: e.target.value })}
                placeholder="Built a budgeting app that imports M-Pesa statements and categorizes spending; designed the REST API and PostgreSQL schema…"
              />
            </label>
          </div>
        </div>
      ))}

      <button type="button" onClick={() => onChange([...items, emptyEntry()])} className={addBtnCls}>
        + Add project
      </button>
    </div>
  )
}
