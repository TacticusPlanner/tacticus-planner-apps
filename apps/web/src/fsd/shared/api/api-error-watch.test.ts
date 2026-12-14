import { QueryClient } from "@tanstack/react-query"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ApiError } from "./api-client"
import {
  resetApiErrorWatch,
  setApiErrorReporter,
  toShownApiError,
  watchApiErrors,
} from "./api-error-watch"

afterEach(() => {
  resetApiErrorWatch()
})

function setUp(now = () => 0) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const report = vi.fn()
  setApiErrorReporter(report)
  const stop = watchApiErrors(queryClient, now)
  return { queryClient, report, stop }
}

const notFound = () =>
  new ApiError(404, "Not found", {
    issueCode: "goalNotFound",
    route: "/api/v1/goals/{goalId}",
  })

describe("toShownApiError", () => {
  it("reads the route template without the version prefix, the status and the issue code", () => {
    expect(toShownApiError(notFound(), "query")).toEqual({
      apiRoute: "/goals/{goalId}",
      status: 404,
      issueCode: "goalNotFound",
      kind: "query",
    })
  })

  it("reports a request with no response as status 0", () => {
    expect(
      toShownApiError(new TypeError("Failed to fetch"), "mutation")
    ).toEqual({
      apiRoute: "unknown",
      status: 0,
      issueCode: null,
      kind: "mutation",
    })
  })

  it("skips sign-in failures and errors that aren't API errors", () => {
    expect(
      toShownApiError(new ApiError(401, "Unauthorized"), "query")
    ).toBeNull()
    expect(toShownApiError(new Error("boom"), "query")).toBeNull()
  })
})

describe("watchApiErrors", () => {
  it("reports a query that fails with nothing to show", async () => {
    const { queryClient, report } = setUp()
    await queryClient
      .query({ queryKey: ["goal"], queryFn: () => Promise.reject(notFound()) })
      .catch(() => {})
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ apiRoute: "/goals/{goalId}", kind: "query" })
    )
  })

  it("doesn't report a background refetch that fails while earlier data stays", async () => {
    const { queryClient, report } = setUp()
    queryClient.setQueryData(["goal"], { id: 1 })
    await queryClient
      .query({
        queryKey: ["goal"],
        queryFn: () => Promise.reject(notFound()),
        staleTime: 0,
      })
      .catch(() => {})
    expect(report).not.toHaveBeenCalled()
  })

  it("reports a failed mutation", async () => {
    const { queryClient, report } = setUp()
    await queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: () => Promise.reject(notFound()) })
      .execute(undefined)
      .catch(() => {})
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "mutation", status: 404 })
    )
  })

  it("reports the same route and status at most once a minute", async () => {
    let time = 0
    const { queryClient, report } = setUp(() => time)
    const fail = (key: string) =>
      queryClient
        .query({ queryKey: [key], queryFn: () => Promise.reject(notFound()) })
        .catch(() => {})
    await fail("a")
    time = 30_000
    await fail("b")
    expect(report).toHaveBeenCalledTimes(1)
    time = 61_000
    await fail("c")
    expect(report).toHaveBeenCalledTimes(2)
  })

  it("drops errors while no reporter is set and stops when asked", async () => {
    const { queryClient, report, stop } = setUp()
    setApiErrorReporter(null)
    const fail = (key: string) =>
      queryClient
        .query({ queryKey: [key], queryFn: () => Promise.reject(notFound()) })
        .catch(() => {})
    await fail("a")
    setApiErrorReporter(report)
    stop()
    await fail("b")
    expect(report).not.toHaveBeenCalled()
  })
})
