import { Router } from 'express'
import type { Request, Response } from 'express'
import type { ApplicationModel } from '../../generated/prisma/models'
import type { TailoredResume } from '../../../shared/resume'
import { extractKeywords, measureCoverage, resumeToText } from '../../../shared/keywordMatch'
import { prisma } from '../lib/prisma'
import { getAccess } from '../lib/access'
import { requireAuth } from '../middleware/auth'
import { parseBaseResume, parseTailoredResume } from '../lib/validateResume'
import { TailorError, tailorResume } from '../services/tailorResume'
import { OpenAIError } from '../services/openai'
import { renderResumePdfStream } from '../services/resumePdf'
import { renderCoverLetterPdfStream } from '../services/coverLetterPdf'

export const applicationsRouter = Router()

applicationsRouter.use(requireAuth)

type CreatePayload = {
  companyName: string
  roleTitle: string
  jobDescriptionText: string
}

function validateCreate(body: unknown): CreatePayload | string {
  const r =
    body !== null && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const { companyName, roleTitle, jobDescriptionText } = r

  if (typeof companyName !== 'string' || companyName.trim().length === 0)
    return 'companyName is required'
  if (typeof roleTitle !== 'string' || roleTitle.trim().length === 0)
    return 'roleTitle is required'
  if (typeof jobDescriptionText !== 'string' || jobDescriptionText.trim().length < 30)
    return 'jobDescriptionText must be at least 30 characters — paste the full job description'

  return {
    companyName: companyName.trim(),
    roleTitle: roleTitle.trim(),
    jobDescriptionText: jobDescriptionText.trim(),
  }
}

/** Loads the application only if it belongs to the caller; writes the error response and returns null otherwise. */
async function findOwned(req: Request, res: Response): Promise<ApplicationModel | null> {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid application id' })
    return null
  }

  const application = await prisma.application.findFirst({
    where: { id, userId: req.userId! },
  })
  if (!application) {
    res.status(404).json({ error: 'Application not found' })
    return null
  }
  return application
}

applicationsRouter.post('/', async (req, res) => {
  const parsed = validateCreate(req.body)
  if (typeof parsed === 'string') {
    res.status(400).json({ error: parsed })
    return
  }

  const application = await prisma.application.create({
    data: { userId: req.userId!, ...parsed },
  })
  res.status(201).json({ application })
})

applicationsRouter.get('/', async (req, res) => {
  const applications = await prisma.application.findMany({
    where: { userId: req.userId! },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      companyName: true,
      roleTitle: true,
      status: true,
      matchScore: true,
      createdAt: true,
    },
  })
  res.json({ applications })
})

applicationsRouter.get('/:id', async (req, res) => {
  const application = await findOwned(req, res)
  if (!application) return
  res.json({ application })
})

applicationsRouter.post('/:id/tailor', async (req, res) => {
  const application = await findOwned(req, res)
  if (!application) return

  const user = await prisma.user.findUnique({ where: { id: req.userId! } })
  if (!user) {
    res.status(401).json({ error: 'Account no longer exists' })
    return
  }

  const access = getAccess(user)
  if (!access.hasAccess) {
    res.status(402).json({
      error: 'Your free trial has been used — subscribe to keep tailoring resumes',
    })
    return
  }

  const profile = await prisma.profile.findUnique({ where: { userId: req.userId! } })
  if (!profile) {
    res.status(400).json({ error: 'Set up your base resume profile before tailoring' })
    return
  }

  // Re-validate what comes out of the JSON column rather than casting.
  const baseResume = parseBaseResume(profile.baseResumeJson)
  if (typeof baseResume === 'string') {
    res.status(500).json({ error: 'Stored profile is invalid — please re-save your profile' })
    return
  }

  try {
    const result = await tailorResume(baseResume, application.jobDescriptionText)

    const resumeData = {
      tailoredResumeJson: {
        ...result.tailoredResume,
        missingKeywords: result.missingKeywords,
      },
      matchScore: result.matchScore,
      tailoredMatchScore: result.tailoredMatchScore,
      coverLetterText: result.coverLetterText,
      profileSuggestionsJson: result.profileSuggestions,
    }

    // The free trial is only consumed by a successful tailor — a failed AI
    // call must never burn it. Testing mode (paywall disabled) never burns it.
    const updated = access.subscribed || access.testing
      ? await prisma.application.update({ where: { id: application.id }, data: resumeData })
      : await prisma.$transaction(async (tx) => {
          const claimed = await tx.user.updateMany({
            where: { id: user.id, freeTrialUsedAt: null },
            data: { freeTrialUsedAt: new Date() },
          })
          if (claimed.count === 0) return null
          return tx.application.update({ where: { id: application.id }, data: resumeData })
        })

    if (!updated) {
      res.status(402).json({ error: 'Your free trial has already been used' })
      return
    }

    res.json({ application: updated })
  } catch (err) {
    console.error('Tailoring failed', { error: err instanceof Error ? err.name : 'UnknownError' })
    res.status(502).json({
      error: err instanceof TailorError || err instanceof OpenAIError ? err.message : 'AI tailoring failed — please try again',
    })
  }
})

/** Loads the caller's identity + profile links for PDF document headers. */
async function loadSenderInfo(userId: number) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) return null

  const profile = await prisma.profile.findUnique({ where: { userId } })
  const base = profile ? parseBaseResume(profile.baseResumeJson) : null
  const links = base && typeof base !== 'string' ? base.links : { linkedin: '', portfolio: '' }
  return { user, links }
}

function slugify(...parts: string[]): string {
  return parts
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

applicationsRouter.get('/:id/pdf', async (req, res) => {
  const application = await findOwned(req, res)
  if (!application) return

  // Tailored content stays downloadable after the trial/subscription that
  // produced it ends — the paywall gates creating content, not keeping it.
  if (!application.tailoredResumeJson) {
    res.status(409).json({ error: 'Tailor the resume before downloading the PDF' })
    return
  }

  const resume = parseTailoredResume(application.tailoredResumeJson)
  if (typeof resume === 'string') {
    res.status(500).json({ error: 'Stored tailored resume is invalid — please tailor again' })
    return
  }

  const sender = await loadSenderInfo(req.userId!)
  if (!sender) {
    res.status(401).json({ error: 'Account no longer exists' })
    return
  }

  try {
    const stream = await renderResumePdfStream({
      name: sender.user.name,
      email: sender.user.email,
      links: sender.links,
      resume,
    })
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${slugify(sender.user.name, application.roleTitle) || 'resume'}.pdf"`,
    )
    stream.pipe(res)
  } catch (err) {
    console.error('PDF generation failed:', err)
    res.status(500).json({ error: 'Failed to generate PDF' })
  }
})

applicationsRouter.get('/:id/cover-letter/pdf', async (req, res) => {
  const application = await findOwned(req, res)
  if (!application) return

  if (!application.coverLetterText) {
    res.status(409).json({ error: 'Tailor the resume first — the cover letter is generated with it' })
    return
  }

  const sender = await loadSenderInfo(req.userId!)
  if (!sender) {
    res.status(401).json({ error: 'Account no longer exists' })
    return
  }

  try {
    const stream = await renderCoverLetterPdfStream({
      name: sender.user.name,
      email: sender.user.email,
      links: sender.links,
      companyName: application.companyName,
      roleTitle: application.roleTitle,
      letterText: application.coverLetterText,
    })
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${slugify(sender.user.name, application.roleTitle, 'cover-letter') || 'cover-letter'}.pdf"`,
    )
    stream.pipe(res)
  } catch (err) {
    console.error('Cover letter PDF generation failed:', err)
    res.status(500).json({ error: 'Failed to generate cover letter PDF' })
  }
})

applicationsRouter.patch('/:id', async (req, res) => {
  const application = await findOwned(req, res)
  if (!application) return

  // PATCH only edits tailored content — without this gate a user who never
  // tailored (no trial/subscription) could hand-write a tailoredResumeJson.
  if (!application.tailoredResumeJson) {
    res.status(402).json({ error: 'Tailor this application before editing its content' })
    return
  }

  const { tailoredResumeJson, coverLetterText } = req.body ?? {}
  if (tailoredResumeJson === undefined && coverLetterText === undefined) {
    res.status(400).json({ error: 'Nothing to update — provide tailoredResumeJson and/or coverLetterText' })
    return
  }

  const data: {
    tailoredResumeJson?: TailoredResume
    tailoredMatchScore?: number
    coverLetterText?: string
  } = {}

  if (coverLetterText !== undefined) {
    if (typeof coverLetterText !== 'string' || coverLetterText.trim().length === 0) {
      res.status(400).json({ error: 'coverLetterText must be a non-empty string' })
      return
    }
    data.coverLetterText = coverLetterText
  }

  if (tailoredResumeJson !== undefined) {
    const parsed = parseTailoredResume(tailoredResumeJson)
    if (typeof parsed === 'string') {
      res.status(400).json({ error: parsed })
      return
    }
    const keywords = extractKeywords(application.jobDescriptionText)
    const coverage = measureCoverage(resumeToText(parsed), keywords)
    data.tailoredResumeJson = { ...parsed, missingKeywords: coverage.missing.slice(0, 15) }
    data.tailoredMatchScore = coverage.score
  }

  const updated = await prisma.application.update({ where: { id: application.id }, data })
  res.json({ application: updated })
})
