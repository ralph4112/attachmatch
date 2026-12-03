import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../../lib/api'
import { inputCls } from '../profile/styles'

interface PaywallPanelProps {
  /** Called once the subscription payment is confirmed. */
  onSubscribed: () => void
}

type Phase = 'idle' | 'pushing' | 'waiting' | 'failed'

const POLL_INTERVAL_MS = 3000
const MAX_POLLS = 25 // ~75 seconds

export default function PaywallPanel({ onSubscribed }: PaywallPanelProps) {
  const [phone, setPhone] = useState('')
  const [paymentId, setPaymentId] = useState<number | null>(null)
  const [priceKes, setPriceKes] = useState<number | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<{ priceKes: number }>('/api/payments/config')
      .then((data) => setPriceKes(data.priceKes))
      .catch(() => setPriceKes(null))
  }, [])

  useEffect(() => {
    if (phase !== 'waiting' || paymentId === null) return

    const controller = new AbortController()
    const deadline = Date.now() + MAX_POLLS * POLL_INTERVAL_MS
    let timer: ReturnType<typeof setTimeout>

    async function poll() {
      if (Date.now() >= deadline) {
        setPhase('failed')
        setError('Still waiting for confirmation. If you paid, refresh this page before trying again.')
        return
      }
      try {
        const data = await api<{ payment: { status: string } | null }>(
          `/api/payments/status?id=${paymentId}`,
          { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]) },
        )
        if (controller.signal.aborted) return

        if (data.payment?.status === 'completed') {
          onSubscribed()
          return
        }
        if (data.payment?.status === 'failed') {
          setPhase('failed')
          setError('Payment failed or was cancelled. You can try again.')
          return
        }
      } catch {
        // Retry transient errors within the same deadline.
      }
      if (!controller.signal.aborted) timer = setTimeout(() => void poll(), POLL_INTERVAL_MS)
    }

    timer = setTimeout(() => void poll(), POLL_INTERVAL_MS)
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [phase, paymentId, onSubscribed])

  async function handlePay(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setPhase('pushing')
    try {
      const { payment } = await api<{ payment: { id: number } }>('/api/payments/stk-push', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber: phone }),
      })
      setPaymentId(payment.id)
      setPhase('waiting')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start payment')
      setPhase('failed')
    }
  }

  if (phase === 'waiting') {
    return (
      <section role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-6 text-center space-y-3">
        <div className="flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
        </div>
        <p className="font-medium text-ink">Check your phone</p>
        <p className="text-sm text-muted">
          Enter your M-Pesa PIN to authorize the subscription. This page updates automatically.
        </p>
      </section>
    )
  }

  return (
    <section className="rounded-2xl border border-line bg-panel p-6 space-y-4">
      <div className="text-center">
        <p className="text-body">Your free trial has been used.</p>
        <p className="mt-1 text-sm text-muted">
          Subscribe for unlimited AI tailoring, match scores and cover letters —{' '}
          {priceKes !== null ? `KES ${priceKes.toLocaleString()}` : '…'} per month, cancel anytime.
        </p>
      </div>

      <form onSubmit={handlePay} className="mx-auto flex max-w-sm flex-col gap-3">
        <label htmlFor="mpesa-phone" className="font-medium text-body">M-Pesa phone number</label>
        <input
          id="mpesa-phone"
          type="tel"
          autoComplete="tel"
          className={`${inputCls} text-center`}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="M-Pesa number, e.g. 0712 345 678"
          required
        />
        <button
          type="submit"
          disabled={phase === 'pushing'}
          className="rounded-lg bg-accent px-6 py-2 font-medium text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {phase === 'pushing'
            ? 'Sending prompt…'
            : `Subscribe${priceKes !== null ? ` — KES ${priceKes.toLocaleString()}/month` : ''}`}
        </button>
      </form>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200/60 bg-red-50/50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
    </section>
  )
}
