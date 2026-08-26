import 'dotenv/config'
import { prisma } from '../src/lib/prisma'

// Round-trips all four models, then cleans up in FK-safe order.
const user = await prisma.user.create({
  data: {
    email: `smoke-${Date.now()}@test.dev`,
    passwordHash: 'not-a-real-hash',
    name: 'Smoke Test',
    profile: {
      create: {
        baseResumeJson: {
          summary: 'CS student at UoN',
          education: [],
          experience: [],
          skills: ['TypeScript'],
          links: { linkedin: '', portfolio: '' },
        },
      },
    },
    applications: {
      create: {
        companyName: 'Safaricom',
        roleTitle: 'Software Engineering Intern',
        jobDescriptionText: 'Build APIs...',
      },
    },
  },
  include: { profile: true, applications: true },
})

console.log(
  `created user#${user.id} (${user.email}) | profile: ${!!user.profile} | applications: ${user.applications.length}`,
)

const app = user.applications[0]!
const payment = await prisma.payment.create({
  data: {
    userId: user.id,
    applicationId: app.id,
    phoneNumber: '254700000000',
    amountKes: 50,
  },
})
console.log(`created payment#${payment.id} status=${payment.status}`)

await prisma.payment.deleteMany({ where: { userId: user.id } })
await prisma.application.deleteMany({ where: { userId: user.id } })
await prisma.profile.deleteMany({ where: { userId: user.id } })
await prisma.user.delete({ where: { id: user.id } })
console.log('cleaned up — database round-trip OK')

await prisma.$disconnect()
