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
    <div className="w-full max-w-sm rounded-2xl border border-line bg-panel p-8 shadow-xl">
      <h1 className="text-2xl font-semibold text-ink">
        {isSignup ? 'Create your account' : 'Welcome back'}
      </h1>
      <p className="mt-1 text-sm text-muted">
        {isSignup
          ? 'Set up your base CV for attachments and internships.'
          : 'Log in to continue to AttachMatch.'}
      </p>

      <div className={googleAvailable ? 'mt-6' : undefined}>
        <GoogleSignInButton
          mode={mode}
          disabled={submitting}
          onCredential={onGoogle}
          onError={setError}
          onAvailabilityChange={setGoogleAvailable}
        />
      </div>

      {googleAvailable && (
        <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
          <span className="h-px flex-1 bg-line" />
          or
          <span className="h-px flex-1 bg-line" />
        </div>
      )}

      <form onSubmit={handleSubmit} className={googleAvailable ? 'space-y-4' : 'mt-6 space-y-4'} noValidate>
        {isSignup && (
          <label className="block">
            <span className="mb-1 block text-sm text-body">Full name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              className="w-full rounded-lg border border-line-strong bg-canvas px-3 py-2 text-ink outline-none focus:border-accent"
              placeholder="Amina Otieno"
            />
          </label>
        )}

        <label className="block">
          <span className="mb-1 block text-sm text-body">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            className="w-full rounded-lg border border-line-strong bg-canvas px-3 py-2 text-ink outline-none focus:border-accent"
            placeholder="you@students.uonbi.ac.ke"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm text-body">Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            required
            minLength={8}
            className="w-full rounded-lg border border-line-strong bg-canvas px-3 py-2 text-ink outline-none focus:border-accent"
            placeholder="At least 8 characters"
          />
        </label>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200/60 bg-red-50/50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-accent py-2 font-medium text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Please wait…' : isSignup ? 'Sign up' : 'Log in'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        {isSignup ? (
          <>
            Already have an account?{' '}
            <Link to="/login" className="text-accent hover:underline">
              Log in
            </Link>
          </>
        ) : (
          <>
            New here?{' '}
            <Link to="/signup" className="text-accent hover:underline">
              Create an account
            </Link>
          </>
        )}
      </p>
    </div>
  )
}
