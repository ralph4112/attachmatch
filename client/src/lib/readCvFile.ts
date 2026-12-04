const MAX_FILE_SIZE = 5 * 1024 * 1024
const MAX_PDF_PAGES = 10

// Only text leaves the browser when the user requests an editable draft.
export async function readCvFile(file: File): Promise<string> {
  if (file.size > MAX_FILE_SIZE) throw new Error('Choose a file under 5 MB.')

  const extension = file.name.split('.').at(-1)?.toLowerCase()
  if (extension === 'txt') return (await file.text()).trim()

  if (extension === 'docx') {
    const { extractRawText } = await import('mammoth')
    const { value } = await extractRawText({ arrayBuffer: await file.arrayBuffer() })
    return value.trim()
  }

  if (extension === 'pdf') {
    const { extractText, getDocumentProxy } = await import('unpdf')
    const pdf = await getDocumentProxy(await file.arrayBuffer())
    try {
      if (pdf.numPages > MAX_PDF_PAGES) throw new Error('Choose a PDF with ten pages or fewer.')
      const { text } = await extractText(pdf, { mergePages: true })
      if (text.trim().length === 0) {
        throw new Error('This PDF has no selectable text. Paste the CV text or use the original Word file.')
      }
      return text.trim()
    } finally {
      await pdf.loadingTask.destroy()
    }
  }

  throw new Error('Choose a PDF, Word (.docx) or text (.txt) file.')
}
