import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  READY_AS_OF,
  readinessResponse,
  readinessRowOf,
} from "@/test/fixtures/guild-raid-pages"
import { act, renderHook } from "@/test/render"

const api = vi.hoisted(() => ({ readiness: vi.fn() }))
vi.mock("@/shared/api", async (importOriginal) => {
  const { fakeApiClient } = await import("@/test/fake-api-client")
  return {
    ...(await importOriginal<typeof import("@/shared/api")>()),
    apiClient: fakeApiClient(() => api.readiness()),
  }
})

import { guildRaidPerformanceKeys } from "../api/guild-raid-performance.queries"
import { useLiveReadiness } from "./use-live-readiness"

const AS_OF = Date.parse(READY_AS_OF)
/** One player with 2 of 3 tokens and the next in `nextMinutes`. */
const response = (nextMinutes: number) =>
  readinessResponse([readinessRowOf("Me", 2, {}, nextMinutes)])

function setup(nextMinutes: number) {
  const hook = renderHook(() => useLiveReadiness().live)
  const receive = (minutes: number) =>
    act(async () => {
      hook.queryClient.setQueryData(guildRaidPerformanceKeys.readiness, {
        response: response(minutes),
        receivedAt: performance.now(),
      })
      await vi.advanceTimersByTimeAsync(0)
    })
  const pass = (seconds: number) =>
    act(() => vi.advanceTimersByTimeAsync(seconds * 1000))
  const elapsed = () => (hook.result.current?.nowMs ?? 0) - AS_OF
  const tokens = () => hook.result.current?.rows[0]?.tokens?.current
  const reread = () =>
    act(async () => {
      void hook.queryClient.refetchQueries({
        queryKey: guildRaidPerformanceKeys.readiness,
      })
      await vi.advanceTimersByTimeAsync(0)
    })
  return {
    reread,
    live: () => hook.result.current,
    first: () => receive(nextMinutes),
    receive,
    pass,
    elapsed,
    tokens,
  }
}

beforeEach(() => {
  api.readiness.mockReset().mockReturnValue(new Promise(() => {}))
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe("useLiveReadiness", () => {
  it("counts from when the response arrived, however long the page was open", async () => {
    const live = setup(252)
    await live.pass(600)
    await live.first()
    expect(live.elapsed()).toBeLessThan(60_000)

    await live.pass(180)
    expect(live.elapsed()).toBeGreaterThanOrEqual(120_000)
    expect(live.elapsed()).toBeLessThanOrEqual(180_000)
  })

  it("counts seconds when a token is about to arrive", async () => {
    const live = setup(1)
    await live.first()
    await live.pass(30)
    expect(live.elapsed()).toBeGreaterThanOrEqual(29_000)
    expect(live.tokens()).toBe(2)

    await live.pass(31)
    expect(live.tokens()).toBe(3)
  })

  it("starts over from a newer response", async () => {
    const live = setup(252)
    await live.first()
    await live.pass(600)
    expect(live.elapsed()).toBeGreaterThanOrEqual(540_000)

    await live.receive(252)
    expect(live.elapsed()).toBeLessThan(60_000)
  })

  it("has no figures after a failed first read, and gets them from the next", async () => {
    api.readiness.mockRejectedValue(new Error("down"))
    const live = setup(252)
    await live.pass(1)
    expect(live.live()).toBeNull()

    api.readiness.mockResolvedValue(response(252))
    await live.reread()
    expect(live.tokens()).toBe(2)
  })

  it("keeps counting through a failed reread, and starts over from the retry", async () => {
    const live = setup(252)
    await live.first()
    api.readiness.mockRejectedValue(new Error("down"))
    await live.reread()
    await live.pass(600)
    expect(live.tokens()).toBe(2)
    expect(live.elapsed()).toBeGreaterThanOrEqual(540_000)

    api.readiness.mockResolvedValue(response(252))
    await live.reread()
    expect(live.elapsed()).toBeLessThan(60_000)
  })
})
