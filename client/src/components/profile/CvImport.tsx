import { useState } from 'react'
import { CV_IMPORT_MAX_LENGTH } from '../../../../shared/resume'
import type { BaseResume } from '../../../../shared/resume'
import { api } from '../../lib/api'
import { readCvFile } from '../../lib/readCvFile'
import { inputCls } from './styles'

export default function CvImport({ onApply, disabled }: {
  onApply: (draft: BaseResume) => void
  disabled: boolean
}) {
  const [source, setSource] = useState('')
  const [fileName, setFileName] = useState('')
  const [reading, setReading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [draft, setDraft] = useState<BaseResume | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState(false)

  function changeSource(value: string) {
    setSource(value)
    setDraft(null)
    setApplied(false)
    setError(null)
  }

  async function readFile(file: File) {
    setReading(true)
    setError(null)
    try {
      const text = await readCvFile(file)
      if (!text) throw new Error('This file is empty. Choose another file or paste your CV below.')
      changeSource(text)
      setFileName(file.name)
    } catch (err) {
      const message = err instanceof Error ? err.message : ''
      setError(message.startsWith('Choose') || message.startsWith('This')
        ? message
        : 'Could not read this file. Try an unlocked PDF or Word document, or paste its text.')
    } finally {
      setReading(false)
    }
  }

  async function createDraft() {
    setGenerating(true)
    setDraft(null)
    setError(null)
    setApplied(false)
    try {
      const result = await api<{ draft: BaseResume }>('/api/profile/import', {
        method: 'POST',
        body: JSON.stringify({ text: source.trim() }),
        signal: AbortSignal.timeout(38_000),
      })
      setDraft(result.draft)
    } catch (err) {
      setError(err instanceof Error && err.name !== 'TimeoutError' ? err.message : 'The request took too long. Try again.')
    } finally {
      setGenerating(false)
    }
  }

  const sourceLength = source.trim().length
  const busy = reading || generating
  const importable = sourceLength >= 40 && sourceLength <= CV_IMPORT_MAX_LENGTH

  return (
    <details className="cv-import">
      <summary>
        <span>
          <strong>Import an existing CV</strong>
          <span>Start with a file or paste your CV text.</span>
        </span>
      </summary>
      <div className="cv-import-body">
        <label className="cv-file">
          <span className="font-semibold">Choose a CV file</span>
          <span className="text-sm text-muted">PDF, DOCX or TXT up to 5 MB</span>
          <input
            type="file"
            accept=".pdf,.docx,.txt"
            disabled={busy}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file) void readFile(file)
            }}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">CV text</span>
          <textarea
            className={`${inputCls} min-h-36`}
            value={source}
            disabled={busy}
            onChange={(event) => changeSource(event.target.value)}
            placeholder="Paste the text of your CV here"
          />
        </label>
        <p className="text-sm text-muted">
          Creating a draft sends the text above to OpenAI. Remove any details you prefer to keep private.
        </p>
        {fileName && <p className="wrap-anywhere text-sm text-muted" role="status">Read {fileName}</p>}
        {sourceLength > CV_IMPORT_MAX_LENGTH && (
          <p className="text-sm text-red-800" role="alert">Trim the text to 20,000 characters before creating a draft.</p>
        )}
        {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
        <button type="button" className="button button-secondary" disabled={!importable || busy} onClick={() => void createDraft()}>
          {reading ? 'Reading file…' : generating ? 'Creating draft…' : 'Create editable draft'}
        </button>
        {draft && (
          <div className="cv-import-result">
            <div>
              <strong role="status">Draft ready</strong>
              <p className="text-sm text-body">Applying it replaces the fields in this editor. Review the imported details before saving.</p>
            </div>
            <button
              type="button"
              className="button button-primary"
              disabled={disabled}
              onClick={() => {
                onApply(draft)
                setDraft(null)
                setApplied(true)
              }}
            >
              Apply draft
            </button>
          </div>
        )}
        {applied && <p className="text-sm text-accent" role="status">Draft applied. Review it and save your base CV.</p>}
      </div>
    </details>
  )
}
