import { Router } from 'express'
import { prisma } from '../lib/prisma'
import { getAccess } from '../lib/access'
import { requireAuth } from '../middleware/auth'
import { asRecord } from '../lib/validateResume'
import { MpesaError, normalizePhone, stkPush } from '../services/mpesa'

export const paymentsRouter = Router()

const PRICE_KES = Number(process.env.SUBSCRIPTION_PRICE_KES ?? 2600)

paymentsRouter.get('/config', requireAuth, (_req, res) => {
  res.json({ priceKes: PRICE_KES, interval: 'month' })
})

paymentsRouter.post('/stk-push', requireAuth, async (req, res) => {
  const { phoneNumber } = req.body ?? {}

  const phone = normalizePhone(phoneNumber)
  if (!phone) {
    res.status(400).json({ error: 'Enter a valid Safaricom number (e.g. 0712 345 678)' })
    return
  }

  const user = await prisma.user.findUnique({ where: { id: req.userId! } })
  if (!user) {
    res.status(401).json({ error: 'Account no longer exists' })
    return
  }

  const access = getAccess(user)
  if (access.subscribed) {
    res.status(409).json({
      error: `Your subscription is already active until ${access.subscriptionExpiresAt!.toDateString()}`,
    })
    return
  }

  const payment = await prisma.payment.create({
    data: {
      userId: user.id,
      phoneNumber: phone,
      amountKes: PRICE_KES,
    },
  })

  try {
    const result = await stkPush({
      phone,
      amountKes: PRICE_KES,
      accountReference: `SUB-${user.id}`,
    })

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        merchantRequestId: result.merchantRequestId,
        checkoutRequestId: result.checkoutRequestId,
      },
    })

    res.json({
      payment: {
        id: payment.id,
        status: 'pending',
        checkoutRequestId: result.checkoutRequestId,
      },
      customerMessage: result.customerMessage,
    })
  } catch (err) {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: 'failed' } })
    console.error('STK push failed:', err)
    res.status(502).json({
      error: err instanceof MpesaError ? err.message : 'Failed to initiate M-Pesa payment',
    })
  }
})

/**
 * Public webhook called by Daraja with the STK Push result.
 * Always acknowledges with 200 — Daraja retries on non-200s.
 */
paymentsRouter.post('/callback', async (req, res) => {
  try {
    const callback = asRecord(asRecord(req.body?.Body)?.stkCallback)
    if (!callback) {
      res.json({ ResultCode: 0, ResultDesc: 'Accepted' })
      return
    }

    const checkoutRequestId =
      typeof callback.CheckoutRequestID === 'string' ? callback.CheckoutRequestID : null
    const resultCode = Number(callback.ResultCode)

    if (!checkoutRequestId) {
      res.json({ ResultCode: 0, ResultDesc: 'Accepted' })
      return
    }

    const payment = await prisma.payment.findFirst({ where: { checkoutRequestId } })
    if (!payment) {
      console.warn('Callback for unknown checkoutRequestId:', checkoutRequestId)
      res.json({ ResultCode: 0, ResultDesc: 'Accepted' })
      return
    }

    if (resultCode === 0) {
      const metadata = asRecord(callback.CallbackMetadata)
      const items = Array.isArray(metadata?.Item) ? metadata.Item : []
      const receiptItem = items
        .map(asRecord)
        .find((item) => item?.Name === 'MpesaReceiptNumber')
      const receipt =
        receiptItem?.Value !== undefined && receiptItem?.Value !== null
          ? String(receiptItem.Value)
          : null

      // Renewals stack: extend from the current expiry if it's still ahead of us.
      const user = await prisma.user.findUnique({ where: { id: payment.userId } })
      const base =
        user?.subscriptionExpiresAt && user.subscriptionExpiresAt.getTime() > Date.now()
          ? new Date(user.subscriptionExpiresAt)
          : new Date()
      base.setMonth(base.getMonth() + 1)

      await prisma.$transaction([
        prisma.payment.update({
          where: { id: payment.id },
          data: { status: 'completed', mpesaReceiptNumber: receipt },
        }),
        prisma.user.update({
          where: { id: payment.userId },
          data: { subscriptionExpiresAt: base },
        }),
      ])
      console.log(
        `Payment #${payment.id} completed, receipt ${receipt} — subscription active until ${base.toISOString()}`,
      )
    } else {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'failed' },
      })
      console.log(`Payment #${payment.id} failed, ResultCode ${resultCode}: ${callback.ResultDesc}`)
    }
  } catch (err) {
    console.error('Callback processing error:', err)
  }

  res.json({ ResultCode: 0, ResultDesc: 'Accepted' })
})

/** Latest subscription payment for the signed-in user (polled while waiting for the STK callback). */
paymentsRouter.get('/status', requireAuth, async (req, res) => {
  const payment = await prisma.payment.findFirst({
    where: { userId: req.userId! },
    orderBy: { createdAt: 'desc' },
  })

  res.json({
    payment: payment
      ? {
          id: payment.id,
          status: payment.status,
          amountKes: payment.amountKes,
          mpesaReceiptNumber: payment.mpesaReceiptNumber,
          createdAt: payment.createdAt,
        }
      : null,
  })
})
