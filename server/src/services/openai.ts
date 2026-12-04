import { asRecord } from '../lib/validateResume'

const DEFAULT_MODEL = 'gpt-6-luna'

export class OpenAIError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'OpenAIError'
  }
}

export async function generateStructuredResponse(options: {
  name: string
  schema: object
  instructions: string
  input: string
}): Promise<unknown> {
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  if (!apiKey) {
    throw new OpenAIError('AI is not configured on this server')
  }

  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      instructions: options.instructions,
      input: options.input,
      max_output_tokens: 4096,
      store: false,
      ...(model === DEFAULT_MODEL && { reasoning: { effort: 'low' } }),
      text: { format: { type: 'json_schema', name: options.name, strict: true, schema: options.schema } },
    }),
    signal: AbortSignal.timeout(30_000),
  })

  if (!response.ok) {
    // Provider errors can include request content. Log only identifiers and status.
    console.warn('OpenAI request failed', { status: response.status, requestId: response.headers.get('x-request-id') })
    await response.body?.cancel()
    throw new OpenAIError('The AI service is temporarily unavailable. Please try again.')
  }

  const result = asRecord(await response.json())
  if (result?.status !== 'completed' || !Array.isArray(result.output)) {
    throw new OpenAIError('The AI service returned an incomplete response. Please try again.')
  }

  const text = result.output
    .map(asRecord)
    .flatMap((item) => item?.type === 'message' && Array.isArray(item.content) ? item.content : [])
    .map(asRecord)
    .filter((part) => part?.type === 'output_text' && typeof part.text === 'string')
    .map((part) => part?.text)
    .join('')

  if (!text) {
    throw new OpenAIError('The AI service returned no draft. Please review the source and try again.')
  }

  try {
    return JSON.parse(text)
  } catch {
    throw new OpenAIError('The AI service returned an invalid draft. Please try again.')
  }
}
