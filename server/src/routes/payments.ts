import { Router } from 'express'
import { Prisma } from '../../generated/prisma/client'
import { prisma } from '../lib/prisma'
import { getAccess } from '../lib/access'
import { requireAuth } from '../middleware/auth'
import { asRecord } from '../lib/validateResume'
import { MpesaError, normalizePhone, queryStkPush, stkPush } from '../services/mpesa'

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
    console.error('STK push failed', { error: err instanceof Error ? err.name : 'UnknownError' })
    res.status(502).json({
      error: err instanceof MpesaError ? err.message : 'Failed to initiate M-Pesa payment',
    })
  }
})

/** Adds one calendar month, clamping to the last day of shorter months. */
function extendSubscription(expiresAt: Date | null): Date {
  const expiry = new Date(Math.max(expiresAt?.getTime() ?? 0, Date.now()))
  const day = expiry.getUTCDate()
  expiry.setUTCMonth(expiry.getUTCMonth() + 1, 1)
  const lastDay = new Date(expiry)
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0)
  expiry.setUTCDate(Math.min(day, lastDay.getUTCDate()))
  return expiry
}

async function settlePayment(payment: { id: number; userId: number }, result: number, receipt: string | null) {
  for (let attempt = 1; ; attempt++) {
    try {
      await prisma.$transaction(async (tx) => {
        const changed = await tx.payment.updateMany({
          where: { id: payment.id, status: 'pending' },
          data: result === 0
            ? { status: 'completed', mpesaReceiptNumber: receipt }
            : { status: 'failed' },
        })
        if (changed.count === 0 || result !== 0) return

        const user = await tx.user.findUniqueOrThrow({ where: { id: payment.userId } })
        await tx.user.update({
          where: { id: user.id },
          data: { subscriptionExpiresAt: extendSubscription(user.subscriptionExpiresAt) },
        })
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
      return
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2034' || attempt >= 4) {
        throw err
      }
    }
  }
}

/** Daraja callbacks prompt an authenticated status query before payment state changes. */
paymentsRouter.post('/callback', async (req, res) => {
  const callback = asRecord(asRecord(req.body?.Body)?.stkCallback)
  const checkoutId = callback?.CheckoutRequestID
  if (!callback || typeof checkoutId !== 'string' || checkoutId.length === 0 || checkoutId.length > 128) {
    res.status(400).json({ error: 'Invalid payment notification' })
    return
  }

  try {
    const payment = await prisma.payment.findFirst({ where: { checkoutRequestId: checkoutId } })
    if (!payment) {
      // The callback can arrive before the STK push response is saved.
      res.status(503).json({ error: 'Payment reference is not available yet' })
      return
    }

    if (payment.status === 'pending') {
      const result = await queryStkPush(checkoutId)
      if (result === null) {
        res.status(503).json({ error: 'Payment verification is temporarily unavailable' })
        return
      }

      const metadata = asRecord(callback.CallbackMetadata)
      const items = Array.isArray(metadata?.Item) ? metadata.Item.map(asRecord) : []
      const receipt = items.find((item) => item?.Name === 'MpesaReceiptNumber')?.Value
      const amount = items.find((item) => item?.Name === 'Amount')?.Value
      const phone = items.find((item) => item?.Name === 'PhoneNumber')?.Value
      const validReceipt = callback.MerchantRequestID === payment.merchantRequestId &&
        Number(amount) === payment.amountKes && String(phone) === payment.phoneNumber &&
        typeof receipt === 'string' && /^[A-Z0-9]{6,20}$/.test(receipt)
      await settlePayment(payment, result, validReceipt ? receipt : null)
    }
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' })
  } catch (err) {
    console.error('Payment verification failed', { error: err instanceof Error ? err.name : 'UnknownError' })
    res.status(503).json({ error: 'Payment verification is temporarily unavailable' })
  }
})

/** Latest subscription payment for the signed-in user (polled while waiting for the STK callback). */
paymentsRouter.get('/status', requireAuth, async (req, res) => {
  const requestedId = req.query.id
  const paymentId = typeof requestedId === 'string' && /^\d+$/.test(requestedId)
    ? Number(requestedId)
    : undefined
  if (requestedId !== undefined && (!paymentId || paymentId > 2_147_483_647)) {
    res.status(400).json({ error: 'Invalid payment id' })
    return
  }

  const payment = await prisma.payment.findFirst({
    where: { userId: req.userId!, id: paymentId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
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
