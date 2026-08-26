import type { ResumeCertification } from '../../../../shared/resume'
import { addBtnCls, inputCls, labelCls, removeBtnCls } from './styles'

interface CertificationsEditorProps {
  items: ResumeCertification[]
  onChange: (items: ResumeCertification[]) => void
}

const emptyEntry = (): ResumeCertification => ({
  name: '',
  issuer: '',
  year: '',
})

export default function CertificationsEditor({ items, onChange }: CertificationsEditorProps) {
  function update(index: number, patch: Partial<ResumeCertification>) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <div key={index} className="space-y-3 rounded-xl border border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300">
              Certification #{index + 1}
            </span>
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
              <span className={labelCls}>Certification name</span>
              <input
                className={inputCls}
                value={item.name}
                onChange={(e) => update(index, { name: e.target.value })}
                placeholder="AWS Certified Cloud Practitioner"
              />
            </label>
            <label className="block">
              <span className={labelCls}>Issuer</span>
              <input
                className={inputCls}
                value={item.issuer}
                onChange={(e) => update(index, { issuer: e.target.value })}
                placeholder="Amazon Web Services"
              />
            </label>
            <label className="block">
              <span className={labelCls}>Year</span>
              <input
                className={inputCls}
                value={item.year}
                onChange={(e) => update(index, { year: e.target.value })}
                placeholder="2025"
              />
            </label>
          </div>
        </div>
      ))}

      <button type="button" onClick={() => onChange([...items, emptyEntry()])} className={addBtnCls}>
        + Add certification
      </button>
    </div>
  )
}
