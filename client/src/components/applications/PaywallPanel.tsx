import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'
import { inputCls } from '../profile/styles'

interface PaywallPanelProps {
  /** Called once the subscription payment is confirmed. */
  onSubscribed: () => void
}

type Phase = 'idle' | 'pushing' | 'waiting' | 'failed'

const POLL_INTERVAL_MS = 3000
const MAX_POLLS = 25 // ~75 seconds

export default function PaywallPanel({ onSubscribed }: PaywallPanelProps) {
  const { refresh } = useAuth()
  const [phone, setPhone] = useState('')
  const [priceKes, setPriceKes] = useState<number | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api<{ priceKes: number }>('/api/payments/config')
      .then((data) => setPriceKes(data.priceKes))
      .catch(() => setPriceKes(null))
  }, [])

  useEffect(() => {
    if (phase !== 'waiting') return

    let polls = 0
    const timer = setInterval(() => {
      void (async () => {
        polls += 1
        try {
          const data = await api<{ payment: { status: string } | null }>(
            '/api/payments/status',
          )
          if (data.payment?.status === 'completed') {
            clearInterval(timer)
            await refresh()
            onSubscribed()
          } else if (data.payment?.status === 'failed') {
            clearInterval(timer)
            setPhase('failed')
            setError('Payment failed or was cancelled. You can try again.')
          } else if (polls >= MAX_POLLS) {
            clearInterval(timer)
            setPhase('failed')
            setError(
              'Timed out waiting for confirmation. If you completed the payment, refresh this page.',
            )
          }
        } catch {
          // transient error — keep polling
        }
      })()
    }, POLL_INTERVAL_MS)

    return () => clearInterval(timer)
  }, [phase, onSubscribed, refresh])

  async function handlePay(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setPhase('pushing')
    try {
      await api('/api/payments/stk-push', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber: phone }),
      })
      setPhase('waiting')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start payment')
      setPhase('failed')
    }
  }

  if (phase === 'waiting') {
    return (
      <section className="rounded-2xl border border-emerald-800 bg-emerald-950/40 p-6 text-center space-y-3">
        <div className="flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400" />
        </div>
        <p className="font-medium text-slate-100">Check your phone</p>
        <p className="text-sm text-slate-400">
          Enter your M-Pesa PIN to authorize the subscription. This page updates automatically.
        </p>
      </section>
    )
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
      <div className="text-center">
        <p className="text-slate-300">Your free trial has been used.</p>
        <p className="mt-1 text-sm text-slate-500">
          Subscribe for unlimited AI tailoring, match scores and cover letters —{' '}
          {priceKes !== null ? `KES ${priceKes.toLocaleString()}` : '…'} per month, cancel anytime.
        </p>
      </div>

      <form onSubmit={handlePay} className="mx-auto flex max-w-sm flex-col gap-3">
        <input
          type="tel"
          className={`${inputCls} text-center`}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="M-Pesa number, e.g. 0712 345 678"
          required
        />
        <button
          type="submit"
          disabled={phase === 'pushing'}
          className="rounded-lg bg-emerald-500 px-6 py-2 font-medium text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {phase === 'pushing'
            ? 'Sending prompt…'
            : `Subscribe${priceKes !== null ? ` — KES ${priceKes.toLocaleString()}/month` : ''}`}
        </button>
      </form>

      {error && (
        <p className="rounded-lg border border-red-900/60 bg-red-950/50 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </section>
  )
}
