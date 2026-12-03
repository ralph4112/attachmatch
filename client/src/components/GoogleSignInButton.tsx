import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'

const GIS_SRC = 'https://accounts.google.com/gsi/client'

function loadGis(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve()
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`)
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In')), {
        once: true,
      })
    })
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GIS_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load Google Sign-In'))
    document.head.appendChild(script)
  })
}

interface GoogleSignInButtonProps {
  mode: 'login' | 'signup'
  disabled?: boolean
  onCredential: (credential: string) => Promise<void>
  onError: (message: string) => void
  onAvailabilityChange?: (available: boolean) => void
}

export default function GoogleSignInButton({
  mode,
  disabled,
  onCredential,
  onError,
  onAvailabilityChange,
}: GoogleSignInButtonProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const onCredentialRef = useRef(onCredential)
  const onErrorRef = useRef(onError)
  const [available, setAvailable] = useState(false)

  onCredentialRef.current = onCredential
  onErrorRef.current = onError

  useEffect(() => {
    let cancelled = false

    async function mount() {
      try {
        const { clientId } = await api<{ clientId: string | null }>('/api/auth/google-config')
        if (!clientId || cancelled) {
          setAvailable(false)
          onAvailabilityChange?.(false)
          return
        }
        await loadGis()
        if (cancelled || !hostRef.current || !window.google?.accounts?.id) return

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (!response.credential) {
              onErrorRef.current('Google sign-in was cancelled')
              return
            }
            void onCredentialRef.current(response.credential).catch((err) => {
              onErrorRef.current(err instanceof Error ? err.message : 'Google sign-in failed')
            })
          },
        })

        hostRef.current.innerHTML = ''
        window.google.accounts.id.renderButton(hostRef.current, {
          theme: 'outline',
          size: 'large',
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          shape: 'rectangular',
          width: Math.min(320, hostRef.current.parentElement?.clientWidth ?? 320),
        })
        setAvailable(true)
        onAvailabilityChange?.(true)
      } catch {
        if (!cancelled) {
          setAvailable(false)
          onAvailabilityChange?.(false)
        }
      }
    }

    void mount()
    return () => {
      cancelled = true
    }
  }, [mode, onAvailabilityChange])

  return (
    <div className="flex justify-center" aria-hidden={!available}>
      <div
        ref={hostRef}
        className={disabled ? 'pointer-events-none opacity-60' : undefined}
      />
    </div>
  )
}
