import jwt from 'jsonwebtoken'

function requireSecret(): string {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET is not set — copy server/.env.example to server/.env')
  }
  if (process.env.NODE_ENV === 'production' &&
      (Buffer.byteLength(secret) < 32 || secret.startsWith('change-me'))) {
    throw new Error('Set JWT_SECRET to a randomly generated secret of at least 32 bytes')
  }
  return secret
}

const JWT_SECRET: string = requireSecret()

export const AUTH_COOKIE = 'attachmatch_token'
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

export function signAuthToken(userId: number): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: TOKEN_TTL_SECONDS })
}

export function verifyAuthToken(token: string): number | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET)
    const sub = Number(payload.sub)
    return Number.isInteger(sub) && sub > 0 ? sub : null
  } catch {
    return null
  }
}

export function authCookieOptions() {
  const crossSite = Boolean(process.env.FRONTEND_ORIGIN?.trim())
  return {
    httpOnly: true,
    sameSite: (crossSite ? 'none' : 'lax') as 'none' | 'lax',
    secure: process.env.NODE_ENV === 'production' || crossSite,
    maxAge: TOKEN_TTL_SECONDS * 1000,
    path: '/',
  }
}

/** Same flags as authCookieOptions, for clearCookie (maxAge must not be set). */
export function authCookieClearOptions() {
  const { maxAge: _maxAge, ...rest } = authCookieOptions()
  return rest
}
