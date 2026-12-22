import type { ApiSchemas } from "../api"
import { getRequiredEnvironmentValue } from "../config"
import { fetchEnabledFeatureFlags } from "../feature-flags"
import type { FeatureFlag } from "../feature-flags"

import type { SignedInAccount } from "./account-identity"

type SessionDto = ApiSchemas["SessionResponse"]
type LogoutDto = ApiSchemas["LogoutResponse"]

const SESSION_FLAG: FeatureFlag = "SignInSessions"
/** A sign-in waits this long for the flag before it takes the browser flow. */
const FLAG_TIMEOUT_MS = 3000

/** Accompanies the session cookie: the API ignores the cookie without it, so another site cannot make
 *  the browser act for the player. */
export const SESSION_HEADER = "X-Planner-Session"

const sessionRequest = {
  headers: { [SESSION_HEADER]: "1" },
  credentials: "include",
} as const satisfies RequestInit

function apiUrl(path: string): URL {
  return new URL(path, getRequiredEnvironmentValue("VITE_API_BASE_URL"))
}

/** Whether new sign-ins go through the API. Any doubt (offline, slow, an error) reads as no. */
export async function sessionsEnabled(): Promise<boolean> {
  try {
    const flags = await fetchEnabledFeatureFlags(
      AbortSignal.timeout(FLAG_TIMEOUT_MS)
    )
    return flags.includes(SESSION_FLAG)
  } catch {
    return false
  }
}

export type SessionSignIn = {
  /** Path and query to come back to. */
  returnPath: string
  prompt?: string
  loginHint?: string
}

export function sessionSignInUrl(request: SessionSignIn): string {
  const url = apiUrl("/api/v1/auth/login")
  for (const [name, value] of Object.entries(request)) {
    if (value) url.searchParams.set(name, value)
  }
  return url.href
}

/** Who the session cookie belongs to; null when the browser holds no valid session. */
export async function fetchSessionAccount(): Promise<SignedInAccount | null> {
  const response = await fetch(apiUrl("/api/v1/auth/session"), sessionRequest)
  if (!response.ok) {
    throw new Error(`Session request failed with status ${response.status}.`)
  }
  const { session } = (await response.json()) as SessionDto
  return session
    ? {
        id: session.accountId,
        objectId: session.objectId,
        username: session.username,
        email: session.email,
        method: session.signInMethod === "Google" ? "google" : "email",
      }
    : null
}

/** Ends the session at the API. Returns the identity provider's sign-out address, when it has one. */
export async function endSession(): Promise<string | null> {
  const response = await fetch(apiUrl("/api/v1/auth/logout"), {
    ...sessionRequest,
    method: "POST",
  })
  if (!response.ok) {
    throw new Error(`Sign-out failed with status ${response.status}.`)
  }
  return ((await response.json()) as LogoutDto).endSessionUrl
}

/** The API no longer accepts the session cookie: it ran out, or was ended from elsewhere. */
export class SessionEndedError extends Error {
  constructor() {
    super("The session has ended.")
    this.name = "SessionEndedError"
  }
}
