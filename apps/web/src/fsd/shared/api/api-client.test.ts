import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const authorizedFetch = vi.hoisted(() => vi.fn())

vi.mock("@/shared/auth", () => ({ authorizedFetch }))
vi.mock("@/shared/config", () => ({
  getRequiredEnvironmentValue: () => "https://api.example/",
}))

import { lastRequest } from "@/test/last-request"

import {
  ApiError,
  apiClient,
  apiErrorText,
  hasProblemText,
  isTransientApiError,
  publicApiClient,
  unwrap,
} from "./api-client"

describe("API client problem bodies", () => {
  beforeEach(() => {
    authorizedFetch
      .mockReset()
      .mockImplementation((request: Request) => fetch(request))
    vi.restoreAllMocks()
  })

  const putGoal = () =>
    unwrap(
      apiClient().PUT("/api/v1/goals/{goalId}", {
        params: { path: { goalId: "goal-1" } },
        body: {},
      })
    )
  const getGoals = () => unwrap(apiClient().GET("/api/v1/goals"))

  const problem = (status: number, body: object) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/problem+json" },
    })

  it("reads a problem body's issue code, detail and current state", async () => {
    const current = { goalId: "goal-1", revision: 8 }
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      problem(409, {
        title: "Conflict",
        detail: "The goal changed since it was loaded.",
        issueCode: "goalRevisionStale",
        current,
      })
    )

    await expect(putGoal()).rejects.toMatchObject({
      status: 409,
      issueCode: "goalRevisionStale",
      message: "The goal changed since it was loaded.",
      current,
    })
  })

  it("names a validation failure's fields and uses the first field message", async () => {
    const errors = { "target.rank.end": ["Rank must be above the start."] }
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      problem(400, {
        title: "One or more validation errors occurred.",
        issueCode: "validation",
        errors,
      })
    )

    await expect(putGoal()).rejects.toMatchObject({
      status: 400,
      issueCode: "validation",
      message: "Rank must be above the start.",
      errors,
    })
  })

  it("keeps a route's documented extension members", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      problem(400, {
        title: "Bad Request",
        issueCode: "lastProjectMembership",
        blockedGoalIds: ["goal-1"],
        traceId: "trace",
      })
    )

    await expect(putGoal()).rejects.toMatchObject({
      extensions: { blockedGoalIds: ["goal-1"] },
      traceId: "trace",
    })
  })

  it("reads a 429's Retry-After seconds, and leaves them unset without the header", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ title: "Too Many", issueCode: "guildSyncCooldown" }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/problem+json",
            "Retry-After": "42",
          },
        }
      )
    )
    fetchMock.mockResolvedValueOnce(problem(429, { issueCode: "rateLimited" }))

    await expect(putGoal()).rejects.toMatchObject({
      issueCode: "guildSyncCooldown",
      retryAfterSeconds: 42,
    })
    await expect(putGoal()).rejects.toMatchObject({
      issueCode: "rateLimited",
      retryAfterSeconds: undefined,
    })
  })

  it("falls back to the title, then to a generic text for a non-problem body", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    fetchMock.mockResolvedValueOnce(problem(403, { title: "Forbidden" }))
    fetchMock.mockResolvedValueOnce(
      new Response("<html>Bad gateway</html>", { status: 502 })
    )

    await expect(getGoals()).rejects.toEqual(
      new ApiError(403, "Forbidden", { route: "/api/v1/goals" })
    )
    const failure = getGoals()
    await expect(failure).rejects.toMatchObject({
      status: 502,
      issueCode: undefined,
      message: "API request failed with status 502",
    })
  })
})

describe("typed API client", () => {
  beforeEach(() => {
    authorizedFetch
      .mockReset()
      .mockImplementation((request: Request) => fetch(request))
    vi.restoreAllMocks()
  })

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    })

  it("sends the typed query as the signed-in player and returns the body", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(json({ goals: [], orderRevision: 3 }))

    await expect(
      unwrap(
        apiClient().GET("/api/v1/goals", {
          params: { query: { archived: true } },
        })
      )
    ).resolves.toEqual({ goals: [], orderRevision: 3 })

    const request = await lastRequest(fetchMock)
    expect(request.method).toBe("GET")
    expect(request.url).toBe("https://api.example/api/v1/goals?archived=true")
    expect(authorizedFetch).toHaveBeenCalledOnce()
    expect(request.headers.get("Accept")).toBe("application/json")
  })

  it("sends no credentials from the public client", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        json({ playerName: "P", syncedAt: "2026-12-12T00:00:00Z" })
      )

    await unwrap(
      publicApiClient().GET("/api/v1/shared/roster/{token}", {
        params: { path: { token: "abc" } },
      })
    )

    const request = await lastRequest(fetchMock)
    expect(request.url).toBe("https://api.example/api/v1/shared/roster/abc")
    expect(request.headers.get("Authorization")).toBeNull()
    expect(authorizedFetch).not.toHaveBeenCalled()
  })

  it("throws an ApiError from the public client too", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      json({ status: 404, title: "Not Found", issueCode: "notFound" }, 404)
    )

    await expect(
      publicApiClient().GET("/api/v1/shared/roster/{token}", {
        params: { path: { token: "abc" } },
      })
    ).rejects.toMatchObject({ status: 404, issueCode: "notFound" })
  })

  it("serializes the body of a typed write", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(json({ goals: [], orderRevision: 4 }))

    await unwrap(
      apiClient().POST("/api/v1/goals/status", {
        body: { goalIds: ["goal-1"], status: "Paused" },
      })
    )

    const request = await lastRequest(fetchMock)
    expect(request.method).toBe("POST")
    expect(request.body).toEqual({ goalIds: ["goal-1"], status: "Paused" })
    expect(request.headers.get("Content-Type")).toBe("application/json")
  })

  it("throws the same ApiError for a 409 problem", async () => {
    const current = { goalId: "goal-1", revision: 8 }
    const errors = { "target.rank.end": ["Rank must be above the start."] }
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          title: "Conflict",
          detail: "The goal changed since it was loaded.",
          issueCode: "goalRevisionStale",
          current,
          errors,
        }),
        {
          status: 409,
          headers: { "Content-Type": "application/problem+json" },
        }
      )
    )

    const failure = unwrap(
      apiClient().PUT("/api/v1/goals/{goalId}", {
        params: { path: { goalId: "goal-1" } },
        body: {},
      })
    )

    await expect(failure).rejects.toBeInstanceOf(ApiError)
    await expect(failure).rejects.toMatchObject({
      status: 409,
      issueCode: "goalRevisionStale",
      current,
      errors,
      // The route template, never the concrete URL with the goal id.
      route: "/api/v1/goals/{goalId}",
    })
  })

  it("resolves undefined for a 204", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 204 })
    )

    await expect(
      unwrap(
        apiClient().DELETE("/api/v1/goals/{goalId}", {
          params: { path: { goalId: "goal-1" } },
        })
      )
    ).resolves.toBeUndefined()
  })

  describe("when no response comes back", () => {
    const failWith = async (reason: unknown, signal?: AbortSignal) => {
      vi.spyOn(globalThis, "fetch").mockRejectedValue(reason)
      return unwrap(
        apiClient().GET("/api/v1/goals/{goalId}", {
          params: { path: { goalId: "goal-1" } },
          signal,
        })
      ).catch((error: unknown) => error)
    }

    it("throws a transient ApiError with status 0, the route template and the cause", async () => {
      const reason = new TypeError("Failed to fetch")

      const error = await failWith(reason)

      expect(error).toBeInstanceOf(ApiError)
      expect(error).toMatchObject({
        status: 0,
        route: "/api/v1/goals/{goalId}",
        networkCause: "network",
        cause: reason,
      })
      expect(isTransientApiError(error)).toBe(true)
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it("names being offline", async () => {
      vi.stubGlobal("navigator", { onLine: false })

      expect(await failWith(new TypeError("Failed to fetch"))).toMatchObject({
        status: 0,
        networkCause: "offline",
      })
    })

    it.each(["TimeoutError", "AbortError"])(
      "names a time limit that ran out, rejected as %s",
      async (name) => {
        const controller = new AbortController()
        controller.abort(new DOMException("timed out", "TimeoutError"))

        expect(
          await failWith(new DOMException("stopped", name), controller.signal)
        ).toMatchObject({ status: 0, networkCause: "timeout" })
      }
    )

    it("leaves a missing sign-in as it is, so the app can start one", async () => {
      const ended = new Error("The session has ended.")
      authorizedFetch.mockRejectedValue(ended)

      await expect(unwrap(apiClient().GET("/api/v1/goals"))).rejects.toBe(ended)
    })

    it("leaves a cancelled request's AbortError as it is", async () => {
      const controller = new AbortController()
      controller.abort()
      const reason = new DOMException("aborted", "AbortError")

      expect(await failWith(reason, controller.signal)).toBe(reason)
    })
  })
})

describe("apiErrorText", () => {
  it("shows the API's text, and the fallback when the API sent none", () => {
    expect(apiErrorText(new ApiError(400, "Rank is too high."), "Failed")).toBe(
      "Rank is too high."
    )
    expect(
      apiErrorText(
        new ApiError(502, "API request failed with status 502"),
        "Failed"
      )
    ).toBe("Failed")
    expect(apiErrorText(new ApiError(0, "Failed to fetch"), "Failed")).toBe(
      "Failed"
    )
    expect(apiErrorText(new Error("boom"), "Failed")).toBe("Failed")
  })
})

describe("hasProblemText", () => {
  it("tells the API's sentence from the client's status fallback", () => {
    expect(hasProblemText(new ApiError(400, "Rank is too high."))).toBe(true)
    expect(
      hasProblemText(new ApiError(400, "API request failed with status 400"))
    ).toBe(false)
    expect(hasProblemText(new ApiError(0, "Failed to fetch"))).toBe(false)
  })
})
