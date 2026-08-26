import { Router } from 'express'
import { prisma } from '../lib/prisma'
import { requireAuth } from '../middleware/auth'
import { parseBaseResume } from '../lib/validateResume'

export const profileRouter = Router()

profileRouter.use(requireAuth)

profileRouter.get('/', async (req, res) => {
  const profile = await prisma.profile.findUnique({ where: { userId: req.userId! } })
  if (!profile) {
    res.json({ profile: null })
    return
  }

  // Normalize on read so older rows gain sections added later (projects,
  // certifications) with empty defaults instead of missing keys.
  const baseResumeJson = parseBaseResume(profile.baseResumeJson)
  if (typeof baseResumeJson === 'string') {
    res.status(500).json({ error: 'Stored profile is invalid — please re-save your profile' })
    return
  }
  res.json({ profile: { ...profile, baseResumeJson } })
})

profileRouter.put('/', async (req, res) => {
  const parsed = parseBaseResume(req.body?.baseResumeJson)
  if (typeof parsed === 'string') {
    res.status(400).json({ error: parsed })
    return
  }

  const profile = await prisma.profile.upsert({
    where: { userId: req.userId! },
    create: { userId: req.userId!, baseResumeJson: parsed },
    update: { baseResumeJson: parsed },
  })

  res.json({ profile })
})
