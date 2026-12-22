export type SessionReturn = {
  outcome: "success" | "cancelled" | "no_session" | "failed"
  errorCode?: string
}

const OUTCOMES: ReadonlySet<string> = new Set<SessionReturn["outcome"]>([
  "success",
  "cancelled",
  "no_session",
  "failed",
])

/** What the API's sign-in came back with, read from the address and removed from it (spec:
 *  sign-in-sessions). Null on an ordinary load. Runs before the router reads the address. */
export function takeSessionReturn(): SessionReturn | null {
  const url = new URL(window.location.href)
  const outcome = url.searchParams.get("signIn")
  if (outcome === null || !OUTCOMES.has(outcome)) return null

  const errorCode = url.searchParams.get("signInCode")
  url.searchParams.delete("signIn")
  url.searchParams.delete("signInCode")
  window.history.replaceState(
    window.history.state,
    "",
    `${url.pathname}${url.search}${url.hash}`
  )
  return {
    outcome: outcome as SessionReturn["outcome"],
    ...(errorCode ? { errorCode } : {}),
  }
}
