import { OAuth2Client } from 'google-auth-library'

export type GoogleProfile = {
  googleId: string
  email: string
  name: string
}

export class GoogleAuthError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
    this.name = 'GoogleAuthError'
  }
}

export function googleClientId(): string | null {
  const id = process.env.GOOGLE_CLIENT_ID?.trim()
  return id && id.length > 0 ? id : null
}

/** Verifies a Google Identity Services ID token and returns the profile. */
export async function verifyGoogleIdToken(credential: string): Promise<GoogleProfile> {
  const clientId = googleClientId()
  if (!clientId) {
    throw new GoogleAuthError('Google sign-in is not configured', 503)
  }

  const client = new OAuth2Client(clientId)
  let payload
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId })
    payload = ticket.getPayload()
  } catch {
    throw new GoogleAuthError('Google sign-in failed — please try again', 401)
  }

  if (!payload?.sub || !payload.email) {
    throw new GoogleAuthError('Google sign-in failed — please try again', 401)
  }
  if (payload.email_verified === false) {
    throw new GoogleAuthError('Google email is not verified', 401)
  }

  const name = (payload.name ?? payload.email.split('@')[0] ?? 'Student').trim()
  return {
    googleId: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: name.length > 0 ? name : 'Student',
  }
}
