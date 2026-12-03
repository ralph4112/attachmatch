import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import type { NextFunction, Request, Response } from 'express'
import cookieParser from 'cookie-parser'
import { prisma } from './lib/prisma'
import { authRouter } from './routes/auth'
import { profileRouter } from './routes/profile'
import { applicationsRouter } from './routes/applications'
import { paymentsRouter } from './routes/payments'

export const app = express()
app.disable('x-powered-by')
const isProduction = process.env.NODE_ENV === 'production'

// Needed so Secure cookies work behind Render/Railway/Caddy TLS.
if (isProduction) app.set('trust proxy', 1)

const frontendOrigins = new Set(
  (process.env.FRONTEND_ORIGIN ?? '').split(',').map((origin) => origin.trim().replace(/\/$/, '')).filter(Boolean),
)

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  if (isProduction) res.setHeader('Strict-Transport-Security', 'max-age=31536000')
  next()
})

app.use('/api', (req, res, next) => {
  const origin = req.get('Origin')
  const allowedFrontend = origin !== undefined && frontendOrigins.has(origin)
  const sameOrigin = origin === `${req.protocol}://${req.get('host')}`
  res.vary('Origin')
  res.setHeader('Cache-Control', 'no-store')

  if (allowedFrontend) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Access-Control-Allow-Credentials', 'true')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS')
  }

  if (origin && !allowedFrontend && !sameOrigin) {
    res.status(403).json({ error: 'Origin is not allowed' })
    return
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return
  }
  const contentType = req.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase()
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && contentType !== 'application/json') {
    res.status(415).json({ error: 'Send an application/json request body' })
    return
  }
  next()
})

app.use('/api', express.json({ limit: '1mb' }))
app.use(cookieParser())

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ status: 'ok', service: 'attachmatch-server', database: 'connected' })
  } catch {
    res.status(503).json({ error: 'database unreachable' })
  }
})

app.use('/api/auth', authRouter)
app.use('/api/profile', profileRouter)
app.use('/api/applications', applicationsRouter)
app.use('/api/payments', paymentsRouter)

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

/** Vite output lives at client/dist, two levels up from this file (server/src). */
function clientDistDir(): string {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist')
}

function serveClientBuild() {
  const dist = clientDistDir()
  const indexHtml = path.join(dist, 'index.html')
  if (!fs.existsSync(indexHtml)) {
    if (isProduction) {
      console.warn(`Client build not found at ${dist} — run \`npm run build\` from the repo root`)
    }
    return
  }

  app.use(express.static(dist, { index: false, maxAge: isProduction ? '1h' : 0 }))
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next()
      return
    }
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(indexHtml, (err) => {
      if (err) next(err)
    })
  })
}

serveClientBuild()

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err)
    return
  }
  const errorType = err && typeof err === 'object' && 'type' in err ? err.type : undefined
  if (errorType === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON body' })
    return
  }
  if (errorType === 'entity.too.large') {
    res.status(413).json({ error: 'Request body is too large' })
    return
  }
  console.error('Request failed', { method: req.method, error: err instanceof Error ? err.name : 'UnknownError' })
  res.status(500).json({ error: 'Internal server error' })
})
