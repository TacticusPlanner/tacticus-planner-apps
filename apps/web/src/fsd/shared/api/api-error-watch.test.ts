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
      invalidFields: [],
      networkCause: null,
      errorMessage: null,
      kind: "query",
    })
  })

  it("names the invalid fields in order, without their messages", () => {
    const invalid = new ApiError(400, "Start is too high", {
      issueCode: "validation",
      errors: {
        "goals[0].config.rank.start": ["Start is too high"],
        "goals[0].config.rank.end": ["End is required"],
      },
      route: "/api/v1/goals/combined",
    })
    expect(toShownApiError(invalid, "mutation")).toEqual({
      apiRoute: "/goals/combined",
      status: 400,
      issueCode: "validation",
      invalidFields: ["goals[0].config.rank.end", "goals[0].config.rank.start"],
      networkCause: null,
      errorMessage: null,
      kind: "mutation",
    })
  })

  it("reports a request with no response as status 0 with its route and cause", () => {
    expect(
      toShownApiError(
        new ApiError(0, "Failed to fetch", {
          route: "/api/v1/goals",
          networkCause: "offline",
        }),
        "query"
      )
    ).toEqual({
      apiRoute: "/goals",
      status: 0,
      issueCode: null,
      invalidFields: [],
      networkCause: "offline",
      errorMessage: null,
      kind: "query",
    })
  })

  it("reports a TypeError from outside the API client with its message and no route or cause", () => {
    expect(
      toShownApiError(new TypeError("Failed to fetch"), "mutation")
    ).toEqual({
      apiRoute: "unknown",
      status: 0,
      issueCode: null,
      invalidFields: [],
      networkCause: null,
      errorMessage: "Failed to fetch",
      kind: "mutation",
    })
  })

  it.each([
    [
      "Cannot read properties of undefined (reading 'x')",
      "Cannot read properties of undefined (reading 'x')",
    ],
    [
      "Failed to fetch dynamically imported module: https://tacticusplanner.app/assets/a-1b2c.js?v=1",
      "Failed to fetch dynamically imported module: {url}",
    ],
    [
      "Cannot read properties of undefined (reading '3f2b8c1e-5d4a-4e6f-9a7b-0c1d2e3f4a5b')",
      "Cannot read properties of undefined (reading '{id}')",
    ],
    ["Unknown season 123456", "Unknown season {n}"],
    ["", null],
  ])("reports the message %j as %j", (message, expected) => {
    expect(toShownApiError(new TypeError(message), "query")).toEqual(
      expect.objectContaining({ errorMessage: expected })
    )
  })

  it("cuts a long message at 80 characters, after replacing an id on the cut", () => {
    const message = `${"a".repeat(70)} 3f2b8c1e-5d4a-4e6f-9a7b-0c1d2e3f4a5b and more text`
    expect(toShownApiError(new TypeError(message), "query")).toEqual(
      expect.objectContaining({ errorMessage: `${"a".repeat(70)} {id} and ` })
    )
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

  it("counts different invalid fields as the same error within the minute", async () => {
    const { queryClient, report } = setUp()
    const fail = (field: string) =>
      queryClient
        .query({
          queryKey: [field],
          queryFn: () =>
            Promise.reject(
              new ApiError(400, "Invalid", { errors: { [field]: ["Invalid"] } })
            ),
        })
        .catch(() => {})
    await fail("name")
    await fail("target.run")
    expect(report).toHaveBeenCalledTimes(1)
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ invalidFields: ["name"] })
    )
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
