import { acquireAccessToken } from "./authentication"
import { readSessionAccount } from "./session"
import { SESSION_HEADER, SessionEndedError } from "./session-api"

/** `fetch` as the signed-in player: with the session cookie, or with MSAL's access token. Only for the
 *  planner API; the caller makes sure of the address. */
export async function authorizedFetch(
  input: Request | URL,
  init?: RequestInit
): Promise<Response> {
  const request = new Request(input, init)
  if (readSessionAccount()) {
    request.headers.set(SESSION_HEADER, "1")
    const response = await globalThis.fetch(
      new Request(request, { credentials: "include" })
    )
    if (response.status === 401) throw new SessionEndedError()
    return response
  }
  request.headers.set("Authorization", `Bearer ${await acquireAccessToken()}`)
  return globalThis.fetch(request)
}
