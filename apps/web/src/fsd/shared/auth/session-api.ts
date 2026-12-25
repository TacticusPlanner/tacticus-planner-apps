import type { ApiSchemas } from "../api"
import { getRequiredEnvironmentValue } from "../config"

import type { SignedInAccount } from "./account-identity"

type SessionDto = ApiSchemas["SessionResponse"]
type LogoutDto = ApiSchemas["LogoutResponse"]

/** A sign-in waits this long for the API's answer before it takes the browser flow. */
const AVAILABILITY_TIMEOUT_MS = 3000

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

async function readSession(signal?: AbortSignal): Promise<SessionDto> {
  const response = await fetch(apiUrl("/api/v1/auth/session"), {
    ...sessionRequest,
    signal,
  })
  if (!response.ok) {
    throw new Error(`Session request failed with status ${response.status}.`)
  }
  return (await response.json()) as SessionDto
}

/** Whether the API can sign players in: a local one without the client secret can't. Any doubt
 *  (offline, slow, an error) reads as no, and the sign-in then takes the browser flow. */
export async function apiSignInAvailable(): Promise<boolean> {
  try {
    const { canSignIn } = await readSession(
      AbortSignal.timeout(AVAILABILITY_TIMEOUT_MS)
    )
    return canSignIn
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
  const { session } = await readSession()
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
