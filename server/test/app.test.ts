import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { emptyBaseResume } from '../../shared/resume'

const originalFetch = globalThis.fetch
const userIds: number[] = []
const checkoutId = `test-${randomUUID()}`
const email = `ci-${randomUUID()}@example.test`
const password = 'testing-only'
const summary = 'SQL analyst'
const baseResume = { ...emptyBaseResume(), summary, skills: ['SQL'] }
let modelOutcome: 'unavailable' | 'incomplete' | 'completed' = 'unavailable'
let paymentResultAvailable = false
let origin: string
let server: ReturnType<import('express').Express['listen']>
let prisma: typeof import('../src/lib/prisma').prisma

before(async () => {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL to a migrated test database')
  process.env.JWT_SECRET = 'integration-tests-only-secret-32-bytes'
  process.env.FRONTEND_ORIGIN = 'https://ui.example.test'
  process.env.PAYWALL_DISABLED = 'false'
  process.env.OPENAI_API_KEY = 'integration-openai-key'
  delete process.env.OPENAI_MODEL
  process.env.MPESA_ENV = 'sandbox'
  process.env.MPESA_CONSUMER_KEY = 'integration-test-key'
  process.env.MPESA_CONSUMER_SECRET = 'integration-test-secret'
  process.env.MPESA_SHORTCODE = '123456'
  process.env.MPESA_PASSKEY = 'integration-test-passkey'

  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input.toString())
    if (url.hostname === '127.0.0.1') return originalFetch(input, init)
    if (url.hostname === 'sandbox.safaricom.co.ke') {
      if (url.pathname.startsWith('/oauth')) return Response.json({ access_token: 'test' })
      if (url.pathname.endsWith('/query')) {
        if (!paymentResultAvailable) return Response.json({ errorCode: 'processing' })
        return Response.json({ CheckoutRequestID: checkoutId, ResultCode: '0' })
      }
    }
    if (url.href === 'https://api.openai.com/v1/responses') {
      assert.equal(init?.method, 'POST')
      assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer integration-openai-key')
      const request = JSON.parse(String(init?.body))
      assert.equal(request.model, 'gpt-6-luna')
      assert.equal(request.store, false)
      assert.equal(request.text.format.type, 'json_schema')
      assert.equal(request.text.format.strict, true)

      if (modelOutcome === 'unavailable') return Response.json({ error: { message: 'Test unavailable' } }, { status: 429 })
      if (modelOutcome === 'incomplete') return Response.json({ status: 'incomplete', output: [] })

      const { links: _links, ...tailoredResume } = baseResume
      return Response.json({
        status: 'completed',
        output: [{
          type: 'message',
          role: 'assistant',
          content: [{
            type: 'output_text',
            text: JSON.stringify({
              tailoredResume,
              coverLetterText: 'I can help analyse data with SQL.',
              matchScore: 80,
              missingKeywords: [],
              profileSuggestions: [],
            }),
          }],
        }],
      })
    }
    throw new Error(`Unexpected external request to ${url.hostname}`)
  }

  ;({ prisma } = await import('../src/lib/prisma'))
  const { app } = await import('../src/app')
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  origin = `http://127.0.0.1:${address.port}`
})

after(async () => {
  globalThis.fetch = originalFetch
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
  if (prisma) {
    try {
      for (const userId of userIds) {
        await prisma.$transaction([
          prisma.payment.deleteMany({ where: { userId } }),
          prisma.application.deleteMany({ where: { userId } }),
          prisma.profile.deleteMany({ where: { userId } }),
          prisma.user.delete({ where: { id: userId } }),
        ])
      }
    } finally {
      await prisma.$disconnect()
    }
  }
})

function post(path: string, body?: unknown, headers?: Record<string, string>) {
  return originalFetch(`${origin}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

test('API applies its origin and JSON rules and keeps private responses out of caches', async () => {
  const disallowed = await post('/api/auth/logout', {}, { Origin: 'https://other.example.test' })
  assert.equal(disallowed.status, 403)

  const badType = await originalFetch(`${origin}/api/auth/logout`, { method: 'POST', body: 'form' })
  assert.equal(badType.status, 415)

  const sameOrigin = await post('/api/auth/logout', undefined, { Origin: origin })
  assert.equal(sameOrigin.status, 200)
  assert.equal(sameOrigin.headers.get('cache-control'), 'no-store')
  assert.equal(sameOrigin.headers.get('x-content-type-options'), 'nosniff')

  const allowed = await post('/api/auth/logout', {}, { Origin: 'https://ui.example.test' })
  assert.equal(allowed.status, 200)
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://ui.example.test')
})

test('signup is atomic and only one concurrent application can use the free trial', async () => {
  const signup = { email, password, name: 'Test Student' }
  const registrations = await Promise.all([post('/api/auth/signup', signup), post('/api/auth/signup', signup)])
  assert.deepEqual(registrations.map(({ status }) => status).sort(), [201, 409])
  const created = registrations.find((response) => response.status === 201)!
  const { user } = await created.json() as { user: { id: number } }
  userIds.push(user.id)
  const Cookie = created.headers.get('set-cookie')!.split(';', 1)[0]

  await prisma.profile.create({ data: { userId: user.id, baseResumeJson: baseResume } })
  const jobDescriptionText = 'SQL analyst SQL analyst SQL analyst'
  const applications = await Promise.all(['Company A', 'Company B'].map((companyName) =>
    prisma.application.create({ data: { userId: user.id, companyName, roleTitle: 'SQL Analyst', jobDescriptionText } }),
  ))
  const tailor = (id: number) => post(`/api/applications/${id}/tailor`, undefined, { Cookie })

  assert.equal((await tailor(applications[0].id)).status, 502)
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).freeTrialUsedAt, null)
  modelOutcome = 'incomplete'
  assert.equal((await tailor(applications[0].id)).status, 502)
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).freeTrialUsedAt, null)
  modelOutcome = 'completed'
  const tailored = await Promise.all(applications.map(({ id }) => tailor(id)))
  assert.deepEqual(tailored.map(({ status }) => status).sort(), [200, 402])
  const stored = await prisma.application.findMany({ where: { userId: user.id } })
  const completed = stored.filter(({ tailoredResumeJson }) => tailoredResumeJson !== null)
  assert.equal(completed.length, 1)
  assert.equal(completed[0].coverLetterText, 'I can help analyse data with SQL.')
  assert.equal(completed[0].tailoredMatchScore, 100)
})

test('payment callbacks wait for provider confirmation and extend a subscription only once', async () => {
  const expiresAt = new Date('2096-01-31T12:00:00Z')
  const user = await prisma.user.create({
    data: { name: 'Payment test', email: `payment-${randomUUID()}@example.test`, subscriptionExpiresAt: expiresAt },
  })
  userIds.push(user.id)
  const payment = await prisma.payment.create({
    data: { userId: user.id, phoneNumber: '254700000000', amountKes: 2600, checkoutRequestId: checkoutId },
  })
  const notify = () => post('/api/payments/callback', {
    Body: { stkCallback: { CheckoutRequestID: checkoutId, ResultCode: 0 } },
  })
  assert.equal((await notify()).status, 503)
  assert.equal((await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status, 'pending')
  paymentResultAvailable = true
  const delivered = await Promise.all([notify(), notify()])
  assert.deepEqual(delivered.map(({ status }) => status), [200, 200])
  assert.equal((await notify()).status, 200)

  const settled = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id }, include: { user: true } })
  assert.equal(settled.status, 'completed')
  assert.equal(settled.user.subscriptionExpiresAt?.toISOString(), '2096-02-29T12:00:00.000Z')
})

test('repeated unsuccessful sign-in requests are rate limited', async () => {
  let response: Response | undefined
  for (let attempt = 0; attempt < 31; attempt++) {
    response = await post('/api/auth/login', {})
    if (response.status === 429) break
    assert.equal(response.status, 400)
  }
  assert.equal(response?.status, 429)
  assert.ok(response?.headers.has('retry-after'))
})
