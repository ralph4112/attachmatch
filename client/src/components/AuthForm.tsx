import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import GoogleSignInButton from './GoogleSignInButton'

interface AuthFormProps {
  mode: 'login' | 'signup'
  onSubmit: (email: string, password: string, name: string) => Promise<void>
  onGoogle: (credential: string) => Promise<void>
}

export default function AuthForm({ mode, onSubmit, onGoogle }: AuthFormProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [googleAvailable, setGoogleAvailable] = useState(false)

  const isSignup = mode === 'signup'

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (isSignup && name.trim().length === 0) return setError('Name is required')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return setError('Enter a valid email address')
    if (password.length < 8) return setError('Password must be at least 8 characters')

    setSubmitting(true)
    try {
      await onSubmit(email.trim(), password, name.trim())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900/60 p-8 shadow-xl">
      <h1 className="text-2xl font-semibold text-slate-100">
        {isSignup ? 'Create your account' : 'Welcome back'}
      </h1>
      <p className="mt-1 text-sm text-slate-400">
        {isSignup
          ? 'Start tailoring your resume to dream attachments.'
          : 'Log in to continue to AttachMatch.'}
      </p>

      <div className="mt-6">
        <GoogleSignInButton
          mode={mode}
          disabled={submitting}
          onCredential={onGoogle}
          onError={setError}
          onAvailabilityChange={setGoogleAvailable}
        />
      </div>

      {googleAvailable && (
        <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-slate-500">
          <span className="h-px flex-1 bg-slate-800" />
          or
          <span className="h-px flex-1 bg-slate-800" />
        </div>
      )}

      <form onSubmit={handleSubmit} className={googleAvailable ? 'space-y-4' : 'mt-6 space-y-4'} noValidate>
        {isSignup && (
          <label className="block">
            <span className="mb-1 block text-sm text-slate-300">Full name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-emerald-400"
              placeholder="Amina Otieno"
            />
          </label>
        )}

        <label className="block">
          <span className="mb-1 block text-sm text-slate-300">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-emerald-400"
            placeholder="you@students.uonbi.ac.ke"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm text-slate-300">Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            required
            minLength={8}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-emerald-400"
            placeholder="At least 8 characters"
          />
        </label>

        {error && (
          <p className="rounded-lg border border-red-900/60 bg-red-950/50 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-emerald-500 py-2 font-medium text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Please wait…' : isSignup ? 'Sign up' : 'Log in'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-400">
        {isSignup ? (
          <>
            Already have an account?{' '}
            <Link to="/login" className="text-emerald-400 hover:underline">
              Log in
            </Link>
          </>
        ) : (
          <>
            New here?{' '}
            <Link to="/signup" className="text-emerald-400 hover:underline">
              Create an account
            </Link>
          </>
        )}
      </p>
    </div>
  )
}
