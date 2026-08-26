import type { AuthUser } from '../auth/AuthContext'

export type AccessInfo = {
  hasAccess: boolean
  subscribed: boolean
  trialAvailable: boolean
  /** True while the server has PAYWALL_DISABLED=true — gates open for testing. */
  testing: boolean
}

/** Mirrors the server-side rule in server/src/lib/access.ts. */
export function getAccess(user: AuthUser | null): AccessInfo {
  if (!user) return { hasAccess: false, subscribed: false, trialAvailable: false, testing: false }
  const testing = user.paywallDisabled === true
  const subscribed =
    !!user.subscriptionExpiresAt && new Date(user.subscriptionExpiresAt).getTime() > Date.now()
  const trialAvailable = !user.freeTrialUsedAt
  return { hasAccess: testing || subscribed || trialAvailable, subscribed, trialAvailable, testing }
}
