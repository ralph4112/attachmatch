import 'dotenv/config'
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

const app = express()
const PORT = Number(process.env.PORT) || 4000
const HOST = process.env.HOST ?? '0.0.0.0'
const isProduction = process.env.NODE_ENV === 'production'

// Needed so Secure cookies work behind Render/Railway/Caddy TLS.
if (isProduction) app.set('trust proxy', 1)

function frontendOrigins(): string[] {
  return (process.env.FRONTEND_ORIGIN ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean)
}

/** Allows the Vercel UI to call this API with cookies (split-origin deploy). */
app.use((req, res, next) => {
  const origin = req.headers.origin
  if (origin && frontendOrigins().includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Access-Control-Allow-Credentials', 'true')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
    res.setHeader('Vary', 'Origin')
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return
  }
  next()
})

app.use(express.json({ limit: '1mb' }))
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

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  // Malformed JSON bodies surface here as a body-parser SyntaxError
  if (err instanceof SyntaxError && 'status' in err && (err as { status: number }).status === 400) {
    res.status(400).json({ error: 'Invalid JSON body' })
    return
  }
  console.error(err)
  res.status(500).json({ error: 'Internal server error' })
})

const server = app.listen(PORT, HOST, () => {
  console.log(`AttachMatch server listening on http://${HOST}:${PORT}`)
})

process.on('SIGTERM', () => {
  server.close(() => void prisma.$disconnect())
})
