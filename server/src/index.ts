import 'dotenv/config'
import { app } from './app'
import { prisma } from './lib/prisma'

const port = Number(process.env.PORT) || 4000
const host = process.env.HOST ?? '0.0.0.0'

const server = app.listen(port, host, () => {
  console.log(`AttachMatch server listening on http://${host}:${port}`)
})

function shutdown() {
  server.close(() => {
    void prisma.$disconnect().catch(() => {
      process.exitCode = 1
      console.error('Database disconnect failed')
    })
  })
}
process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
