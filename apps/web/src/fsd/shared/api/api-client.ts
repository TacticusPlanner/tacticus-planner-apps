import createClient from "openapi-fetch"
import type { Client, Middleware } from "openapi-fetch"

import { getRequiredEnvironmentValue } from "../config"
import { authorizedFetch } from "../auth"

import type { components, paths } from "./schema"

/** The API's request/response schemas, generated from its OpenAPI document (`pnpm api:types`). */
export type ApiSchemas = components["schemas"]

/**
 * Why a request got no response: the browser was offline, the request's own time limit ran out, or
 * anything else that makes fetch reject (DNS, a dropped connection, a blocker, CORS).
 */
export type NetworkCause = "offline" | "timeout" | "network"

/** The parts of an RFC 7807 problem body the client acts on (spec: api-error-handling). */
export type ApiProblem = {
  /** Machine-readable failure kind (`slotOccupied`, `goalRevisionStale`, …); features key on it. */
  issueCode?: string
  /** On a 409: the resource as it stands now, to adopt without another read. */
  current?: unknown
  /** On a 400: messages keyed by field path. */
  errors?: Record<string, string[]>
  /** Any other problem members a route documents (e.g. `blockedGoalIds`). */
  extensions?: Record<string, unknown>
  /** On a 429/503: the `Retry-After` header in whole seconds, when it is a number. */
  retryAfterSeconds?: number
  /** The request's id in the API's logs; what support needs to find a failure. */
  traceId?: string
  /** The route template the request was made to (`/api/v1/goals/{goalId}`): never the concrete URL. */
  route?: string
  /** Set only when no response came back (status 0). */
  networkCause?: NetworkCause
}

export class ApiError extends Error {
  /** The HTTP status, or 0 when no response came back (see `networkCause`). */
  readonly status: number
  readonly issueCode?: string
  readonly current?: unknown
  readonly errors?: Record<string, string[]>
  readonly extensions: Record<string, unknown>
  readonly retryAfterSeconds?: number
  readonly traceId?: string
  readonly route?: string
  readonly networkCause?: NetworkCause

  constructor(status: number, message: string, problem: ApiProblem = {}) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.issueCode = problem.issueCode
    this.current = problem.current
    this.errors = problem.errors
    this.extensions = problem.extensions ?? {}
    this.retryAfterSeconds = problem.retryAfterSeconds
    this.traceId = problem.traceId
    this.route = problem.route
    this.networkCause = problem.networkCause
  }
}

/** `error` as an `ApiError` when its issue code is one of `codes`, else null (spec: api-error-handling:
 *  failure handling keys on the issue code, not on the body shape). */
export function apiIssue(
  error: unknown,
  ...codes: readonly string[]
): ApiError | null {
  return error instanceof ApiError &&
    error.issueCode !== undefined &&
    codes.includes(error.issueCode)
    ? error
    : null
}

/**
 * A failure worth retrying automatically: the request got no response (status 0, or a bare
 * TypeError from a fetch outside this client) or the API answered with a rate limit or a server error —
 * the shape of a rollout or a brief outage. Everything else (4xx, auth errors from the token step,
 * aborts) is a definitive answer and is not retried.
 */
export function isTransientApiError(error: unknown) {
  if (error instanceof ApiError) {
    return error.status === 0 || error.status === 429 || error.status >= 500
  }
  return error instanceof TypeError
}

// RFC 7807 members plus the ones every API problem carries; the rest are route-specific extensions.
const PROBLEM_MEMBERS = new Set([
  "type",
  "title",
  "status",
  "detail",
  "instance",
  "traceId",
  "issueCode",
  "current",
  "errors",
])

/** The untranslated text of an `ApiError` whose response carried no problem sentence. */
function fallbackErrorText(status: number): string {
  return `API request failed with status ${status}`
}

/** Whether the error's text came from the API's problem body rather than the client's fallback. */
export function hasProblemText(error: ApiError): boolean {
  return (
    error.status !== 0 &&
    !!error.message &&
    error.message !== fallbackErrorText(error.status)
  )
}

/**
 * The text to show for a failed call: the API's own, or `fallback` when the API sent none. That
 * covers a response without a problem body (a proxy's error page) and a request that got no response,
 * whose errors carry only untranslated text ("API request failed with status 502", "Failed to fetch").
 */
export function apiErrorText<T>(error: unknown, fallback: T): string | T {
  return error instanceof ApiError && hasProblemText(error)
    ? error.message
    : fallback
}

/**
 * Reads a failed response as one `ApiError`. The text is the first field message of a validation
 * failure (the actionable one), else the problem's `detail`, else its `title`, else a generic
 * "request failed" text — also used for any body that is not a JSON problem (a proxy error page).
 */
async function readError(
  response: Response,
  route?: string
): Promise<ApiError> {
  const generic = fallbackErrorText(response.status)
  // The API sends delta seconds only (never an HTTP date).
  const retryAfter = Number(response.headers.get("Retry-After") ?? NaN)
  const retryAfterSeconds =
    Number.isFinite(retryAfter) && retryAfter >= 0 ? retryAfter : undefined
  let body: unknown
  try {
    body = await response.clone().json()
  } catch {
    return new ApiError(response.status, generic, { retryAfterSeconds, route })
  }
  if (typeof body !== "object" || body === null) {
    return new ApiError(response.status, generic, { retryAfterSeconds, route })
  }
  const {
    title,
    detail,
    issueCode,
    current,
    errors: rawErrors,
    traceId,
  } = body as Record<string, unknown>
  const extensions = Object.fromEntries(
    Object.entries(body).filter(([key]) => !PROBLEM_MEMBERS.has(key))
  )
  const errors =
    typeof rawErrors === "object" && rawErrors !== null
      ? (rawErrors as Record<string, string[]>)
      : undefined
  const text = (value: unknown) =>
    typeof value === "string" && value ? value : undefined
  return new ApiError(
    response.status,
    text(errors && Object.values(errors)[0]?.[0]) ??
      text(detail) ??
      text(title) ??
      generic,
    {
      issueCode: text(issueCode),
      current,
      errors,
      extensions,
      retryAfterSeconds,
      traceId: text(traceId),
      route,
    }
  )
}

const isNamed = (error: unknown, name: string) =>
  (error instanceof DOMException || error instanceof Error) &&
  error.name === name

/** Why fetch rejected, or null when it did not: the caller cancelled the request (an unmounted query),
 *  or the player has to sign in first. */
function networkCauseOf(
  error: unknown,
  signal: AbortSignal
): NetworkCause | null {
  // `AbortSignal.timeout()` rejects with a TimeoutError; some engines report a plain AbortError and
  // keep the TimeoutError as the signal's reason.
  if (
    isNamed(error, "TimeoutError") ||
    (isNamed(error, "AbortError") && isNamed(signal.reason, "TimeoutError"))
  ) {
    return "timeout"
  }
  if (signal.aborted || isNamed(error, "AbortError")) return null
  // fetch itself rejects with a TypeError. Anything else is `authorizedFetch` finding no usable sign-in,
  // which callers act on as it is.
  if (!(error instanceof TypeError)) return null
  return navigator.onLine === false ? "offline" : "network"
}

// Any non-2xx, and any request that got no response, becomes the same ApiError as above, so callers
// never see openapi-fetch's `{ error }` branch or a bare fetch rejection. A cancelled request keeps
// its AbortError: it means "no longer needed", never a failure.
const errors: Middleware = {
  async onResponse({ response, schemaPath }) {
    if (!response.ok) {
      throw await readError(response, schemaPath)
    }
    return response
  },
  onError({ error, request, schemaPath }) {
    const networkCause = networkCauseOf(error, request.signal)
    if (!networkCause) return
    const failure = new ApiError(
      0,
      error instanceof Error ? error.message : fallbackErrorText(0),
      { route: schemaPath, networkCause }
    )
    failure.cause = error
    return failure
  },
}

function createApiClient(
  send: (request: Request) => Promise<Response>
): Client<paths> {
  return createClient<paths>({
    baseUrl: getRequiredEnvironmentValue("VITE_API_BASE_URL").replace(
      /\/$/,
      ""
    ),
    headers: { Accept: "application/json" },
    fetch: send,
  })
}

/**
 * The typed client for `/api/v1` routes (spec: api-contract-sync): paths, params, bodies and responses
 * come from the generated `schema.d.ts`. Built per call: the base URL is read at call time like the
 * rest of the config, and `fetch` is looked up per request so a test's stubbed `fetch` is the one used.
 */
export function apiClient(): Client<paths> {
  const client = createApiClient(authorizedFetch)
  client.use(errors)
  return client
}

/**
 * The typed client for the API's anonymous routes (a shared roster): no credentials, so a signed-out
 * visitor can call them and a signed-in one is not identified to the owner's data. Failures throw the
 * same `ApiError` as `apiClient`.
 */
export function publicApiClient(): Client<paths> {
  const client = createApiClient((request) => globalThis.fetch(request))
  client.use(errors)
  return client
}

/** The response body of a typed call; failures already threw `ApiError` (204 resolves `undefined`). */
export async function unwrap<T>(call: Promise<{ data?: T }>): Promise<T> {
  return (await call).data as T
}
