import { asRecord } from '../lib/validateResume'

export class MpesaError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MpesaError'
  }
}

const BASE_URL =
  process.env.MPESA_ENV === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke'

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value || value.includes('...') || value.startsWith('your-')) {
    throw new MpesaError(`${name} is not configured on the server`)
  }
  return value
}

/** Normalizes Kenyan numbers (0712…, 712…, +254712…, 254712…) to 2547XXXXXXXX. Returns null if invalid. */
export function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const digits = input.replace(/\D/g, '')

  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`
  if (/^254[17]\d{8}$/.test(digits)) return digits
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`
  return null
}

/** Daraja timestamp: YYYYMMDDHHmmss in Africa/Nairobi (UTC+3), independent of server TZ. */
function darajaTimestamp(): string {
  const eat = new Date(Date.now() + 3 * 60 * 60 * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${eat.getUTCFullYear()}${pad(eat.getUTCMonth() + 1)}${pad(eat.getUTCDate())}` +
    `${pad(eat.getUTCHours())}${pad(eat.getUTCMinutes())}${pad(eat.getUTCSeconds())}`
  )
}

let cachedToken: { token: string; expiresAt: number } | null = null

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) return cachedToken.token

  const auth = Buffer.from(
    `${requireEnv('MPESA_CONSUMER_KEY')}:${requireEnv('MPESA_CONSUMER_SECRET')}`,
  ).toString('base64')

  const res = await fetch(`${BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
    signal: AbortSignal.timeout(15_000),
  })
  const body = asRecord(await res.json().catch(() => null))

  if (!res.ok || !body || typeof body.access_token !== 'string') {
    throw new MpesaError(
      `Daraja OAuth failed (HTTP ${res.status}) — check MPESA_CONSUMER_KEY / MPESA_CONSUMER_SECRET`,
    )
  }

  const expiresIn = Number(body.expires_in ?? 3599)
  cachedToken = {
    token: body.access_token,
    expiresAt: Date.now() + (expiresIn - 60) * 1000, // refresh a minute early
  }
  return cachedToken.token
}

export type StkPushResult = {
  merchantRequestId: string
  checkoutRequestId: string
  customerMessage: string
}

export async function stkPush(args: {
  phone: string
  amountKes: number
  accountReference: string
}): Promise<StkPushResult> {
  const shortcode = requireEnv('MPESA_SHORTCODE')
  const passkey = requireEnv('MPESA_PASSKEY')
  const callbackUrl = requireEnv('MPESA_CALLBACK_URL')
  const token = await getAccessToken()

  const timestamp = darajaTimestamp()
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64')

  const res = await fetch(`${BASE_URL}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.round(args.amountKes),
      PartyA: args.phone,
      PartyB: shortcode,
      PhoneNumber: args.phone,
      CallBackURL: callbackUrl,
      AccountReference: args.accountReference,
      TransactionDesc: 'AttachMatch monthly subscription',
    }),
    signal: AbortSignal.timeout(20_000),
  })
  const body = asRecord(await res.json().catch(() => null))

  if (!res.ok || !body) throw new MpesaError(`Daraja STK push failed (HTTP ${res.status})`)
  if (typeof body.errorMessage === 'string') throw new MpesaError(`Daraja: ${body.errorMessage}`)
  if (body.ResponseCode !== '0') {
    throw new MpesaError(
      typeof body.ResponseDescription === 'string'
        ? `Daraja: ${body.ResponseDescription}`
        : 'Daraja rejected the STK push',
    )
  }

  if (typeof body.MerchantRequestID !== 'string' || !body.MerchantRequestID ||
      typeof body.CheckoutRequestID !== 'string' || !body.CheckoutRequestID) {
    throw new MpesaError('Daraja did not return a payment reference')
  }

  return {
    merchantRequestId: body.MerchantRequestID,
    checkoutRequestId: body.CheckoutRequestID,
    customerMessage: String(body.CustomerMessage ?? ''),
  }
}

/** Fetches the authoritative outcome of the original STK push. */
export async function queryStkPush(checkoutRequestId: string): Promise<number | null> {
  const shortcode = requireEnv('MPESA_SHORTCODE')
  const timestamp = darajaTimestamp()
  const password = Buffer.from(`${shortcode}${requireEnv('MPESA_PASSKEY')}${timestamp}`).toString('base64')
  const token = await getAccessToken()

  const response = await fetch(`${BASE_URL}/mpesa/stkpushquery/v1/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
    signal: AbortSignal.timeout(10_000),
  })
  const body = asRecord(await response.json().catch(() => null))
  if (!response.ok || !body || body.CheckoutRequestID !== checkoutRequestId) return null

  const code = body.ResultCode
  if (typeof code === 'number' && Number.isSafeInteger(code)) return code
  if (typeof code === 'string' && /^\d{1,10}$/.test(code)) return Number(code)
  return null
}
