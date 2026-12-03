export type AccessInfo = {
  /** True when the user may tailor right now (active subscription or unused free trial). */
  hasAccess: boolean
  subscribed: boolean
  trialAvailable: boolean
  subscriptionExpiresAt: Date | null
  /** True while PAYWALL_DISABLED=true — gates open, trials not consumed. */
  testing: boolean
}

/** Kill-switch for local testing: PAYWALL_DISABLED=true opens all paywall gates. */
export function isPaywallDisabled(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.PAYWALL_DISABLED === 'true'
}

/**
 * Access rule: an active (unexpired) subscription, or the one free trial
 * every account gets while `freeTrialUsedAt` is still null.
 */
export function getAccess(user: {
  freeTrialUsedAt: Date | null
  subscriptionExpiresAt: Date | null
}): AccessInfo {
  const subscribed =
    !!user.subscriptionExpiresAt && user.subscriptionExpiresAt.getTime() > Date.now()
  const trialAvailable = !user.freeTrialUsedAt
  const testing = isPaywallDisabled()
  return {
    hasAccess: testing || subscribed || trialAvailable,
    subscribed,
    trialAvailable,
    subscriptionExpiresAt: user.subscriptionExpiresAt,
    testing,
  }
}
