// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  FIRST_PLAN_MAX_WAIT_MS,
  useHoldForFirstPlan,
} from "./use-hold-for-first-plan"

type Props = { goalsReady: boolean; planPending: boolean }

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

function render(initialProps: Props) {
  return renderHook((props: Props) => useHoldForFirstPlan(props), {
    initialProps,
  })
}

describe("useHoldForFirstPlan", () => {
  it("holds the ready goals until the plan lands", () => {
    const { result, rerender } = render({ goalsReady: true, planPending: true })
    expect(result.current).toBe(true)

    rerender({ goalsReady: true, planPending: false })

    expect(result.current).toBe(false)
  })

  it("never holds before the goals are ready", () => {
    const { result } = render({ goalsReady: false, planPending: true })

    expect(result.current).toBe(false)
  })

  it("stops holding when the plan takes too long", () => {
    const { result } = render({ goalsReady: true, planPending: true })

    act(() => {
      vi.advanceTimersByTime(FIRST_PLAN_MAX_WAIT_MS)
    })

    expect(result.current).toBe(false)
  })

  it("keeps the first wait's deadline when the goals empty and refill", () => {
    const { result, rerender } = render({ goalsReady: true, planPending: true })
    act(() => {
      vi.advanceTimersByTime(FIRST_PLAN_MAX_WAIT_MS - 400)
    })
    rerender({ goalsReady: false, planPending: true })
    rerender({ goalsReady: true, planPending: true })

    act(() => {
      vi.advanceTimersByTime(400)
    })

    expect(result.current).toBe(false)
  })

  it("doesn't hold again for a later recompute", () => {
    const { result, rerender } = render({ goalsReady: true, planPending: true })
    rerender({ goalsReady: true, planPending: false })

    rerender({ goalsReady: true, planPending: true })

    expect(result.current).toBe(false)
  })
})
