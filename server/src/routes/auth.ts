import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import { Prisma } from '../../generated/prisma/client'
import { prisma } from '../lib/prisma'
import { isPaywallDisabled } from '../lib/access'
import { AUTH_COOKIE, authCookieClearOptions, authCookieOptions, signAuthToken } from '../lib/jwt'
import { requireAuth } from '../middleware/auth'
import { googleClientId, GoogleAuthError, verifyGoogleIdToken } from '../lib/googleAuth'

export const authRouter = Router()

const limitAuthAttempts = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: 'Too many sign-in attempts. Try again in a few minutes.' },
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateSignup(email: unknown, password: unknown, name: unknown): string | null {
  if (typeof name !== 'string' || name.trim().length === 0) return 'Name is required'
  if (typeof email !== 'string' || !EMAIL_RE.test(email)) return 'A valid email is required'
  if (typeof password !== 'string' || password.length < 8)
    return 'Password must be at least 8 characters'
  if (bcrypt.truncates(password)) return 'Password must be 72 bytes or fewer'
  return null
}

function publicUser(user: {
  id: number
  email: string
  name: string
  createdAt: Date
  freeTrialUsedAt: Date | null
  subscriptionExpiresAt: Date | null
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
    freeTrialUsedAt: user.freeTrialUsedAt,
    subscriptionExpiresAt: user.subscriptionExpiresAt,
    paywallDisabled: isPaywallDisabled(),
  }
}

authRouter.post('/signup', limitAuthAttempts, async (req, res) => {
  const { email, password, name } = req.body ?? {}

  const validationError = validateSignup(email, password, name)
  if (validationError) {
    res.status(400).json({ error: validationError })
    return
  }

  const normalizedEmail = email.trim().toLowerCase()
  const passwordHash = await bcrypt.hash(password, 10)
  try {
    const user = await prisma.user.create({
      data: { email: normalizedEmail, passwordHash, name: name.trim() },
    })

    res
      .cookie(AUTH_COOKIE, signAuthToken(user.id), authCookieOptions())
      .status(201)
      .json({ user: publicUser(user) })
  } catch (err) {
    if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002') throw err
    res.status(409).json({ error: 'Email already registered' })
  }
})

authRouter.get('/google-config', (_req, res) => {
  res.json({ clientId: googleClientId() })
})

authRouter.post('/google', limitAuthAttempts, async (req, res) => {
  const credential = req.body?.credential
  if (typeof credential !== 'string' || credential.trim().length === 0) {
    res.status(400).json({ error: 'Google credential is required' })
    return
  }

  try {
    const profile = await verifyGoogleIdToken(credential.trim())

    const byGoogle = await prisma.user.findUnique({ where: { googleId: profile.googleId } })
    if (byGoogle) {
      res.cookie(AUTH_COOKIE, signAuthToken(byGoogle.id), authCookieOptions()).json({
        user: publicUser(byGoogle),
      })
      return
    }

    const byEmail = await prisma.user.findUnique({ where: { email: profile.email } })
    if (byEmail) {
      if (byEmail.googleId && byEmail.googleId !== profile.googleId) {
        res.status(409).json({ error: 'This email is already linked to another Google account' })
        return
      }
      const linked = await prisma.user.update({
        where: { id: byEmail.id },
        data: { googleId: profile.googleId },
      })
      res.cookie(AUTH_COOKIE, signAuthToken(linked.id), authCookieOptions()).json({
        user: publicUser(linked),
      })
      return
    }

    const created = await prisma.user.create({
      data: {
        email: profile.email,
        name: profile.name,
        googleId: profile.googleId,
      },
    })
    res
      .cookie(AUTH_COOKIE, signAuthToken(created.id), authCookieOptions())
      .status(201)
      .json({ user: publicUser(created) })
  } catch (err) {
    if (err instanceof GoogleAuthError) {
      res.status(err.status).json({ error: err.message })
      return
    }
    console.error('Google sign-in failed', { error: err instanceof Error ? err.name : 'UnknownError' })
    res.status(502).json({ error: 'Google sign-in failed — please try again' })
  }
})

authRouter.post('/login', limitAuthAttempts, async (req, res) => {
  const { email, password } = req.body ?? {}
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required' })
    return
  }

  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
  })
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password' })
    return
  }
  if (!user.passwordHash) {
    res.status(401).json({
      error: 'This account uses Google sign-in — continue with Google instead',
    })
    return
  }
  const passwordMatches = await bcrypt.compare(password, user.passwordHash)
  if (!passwordMatches) {
    res.status(401).json({ error: 'Invalid email or password' })
    return
  }

  res.cookie(AUTH_COOKIE, signAuthToken(user.id), authCookieOptions()).json({
    user: publicUser(user),
  })
})

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE, authCookieClearOptions()).json({ ok: true })
})

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId! } })
  if (!user) {
    res.clearCookie(AUTH_COOKIE, authCookieClearOptions())
    res.status(401).json({ error: 'Account no longer exists' })
    return
  }
  res.json({ user: publicUser(user) })
})
