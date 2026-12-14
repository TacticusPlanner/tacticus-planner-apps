import { describe, expect, it } from "vitest"
import type { CaptureResult, Properties } from "posthog-js"

import {
  SAMPLE_RATES,
  isSampledIn,
  sampleCapture,
  sampleRateOf,
} from "./event-sampling"

function capture(event: string, properties: Properties = {}): CaptureResult {
  return {
    uuid: "event-uuid",
    event,
    properties: { distinct_id: "user-1", ...properties },
  }
}

// The first id in the given stream that falls inside (or outside) the sample at `rate`.
function idSampled(stream: string, rate: number, inside: boolean): string {
  for (let index = 0; index < 1000; index++) {
    const id = `user-${index}`
    if (isSampledIn(stream, id, rate) === inside) return id
  }
  throw new Error("no id found")
}

describe("sampleRateOf", () => {
  it("samples web vitals and the LE next-token card", () => {
    expect(sampleRateOf("$web_vitals", {})).toBe(SAMPLE_RATES.webVitals)
    expect(sampleRateOf("legendary_event_next_token_shown", {})).toBe(
      SAMPLE_RATES.nextTokenShown
    )
  })

  it.each([
    { step: "restore_cache", outcome: "success" },
    { step: "restore_frame", outcome: "success" },
    { step: "restore_frame", outcome: "skipped" },
    { step: "quiet_renewal_skipped", outcome: null },
  ])("samples the routine sign-in step $step $outcome", (properties) => {
    expect(sampleRateOf("auth_step", properties)).toBe(
      SAMPLE_RATES.routineAuthStep
    )
  })

  it.each([
    { step: "restore_cache", outcome: "failed" },
    { step: "restore_frame", outcome: "failed" },
    { step: "quiet_renewal_started", outcome: null },
    { step: "quiet_renewal_returned", outcome: "success" },
    { step: "interactive_redirect_started", outcome: null },
    { step: "interactive_redirect_returned", outcome: "no_response" },
  ])("always sends the sign-in step $step $outcome", (properties) => {
    expect(sampleRateOf("auth_step", properties)).toBe(1)
  })

  it("sends every other event in full", () => {
    expect(sampleRateOf("$pageview", {})).toBe(1)
    expect(sampleRateOf("mobile_nav_tapped", {})).toBe(1)
    expect(sampleRateOf("legendary_event_tab_viewed", {})).toBe(1)
  })
})

describe("isSampledIn", () => {
  it("gives a user the same answer every time", () => {
    const first = isSampledIn("$web_vitals", "user-42", 0.25)
    for (let index = 0; index < 5; index++) {
      expect(isSampledIn("$web_vitals", "user-42", 0.25)).toBe(first)
    }
  })

  it("keeps about the given share of users", () => {
    const ids = Array.from({ length: 10_000 }, (_, index) => `user-${index}`)
    const kept = ids.filter((id) => isSampledIn("$web_vitals", id, 0.25))
    expect(kept.length / ids.length).toBeGreaterThan(0.23)
    expect(kept.length / ids.length).toBeLessThan(0.27)
  })

  it("draws a separate sample for each stream", () => {
    const ids = Array.from({ length: 2000 }, (_, index) => `user-${index}`)
    const differ = ids.filter(
      (id) =>
        isSampledIn("$web_vitals", id, 0.25) !==
        isSampledIn("auth_step", id, 0.25)
    )
    expect(differ.length).toBeGreaterThan(0)
  })

  it("keeps everyone at a rate of 1", () => {
    expect(isSampledIn("$pageview", "anyone", 1)).toBe(true)
  })
})

describe("sampleCapture", () => {
  it("passes an unsampled event through untouched", () => {
    const result = capture("$pageview")
    expect(sampleCapture(result)).toBe(result)
    expect(result.properties).not.toHaveProperty("sample_rate")
  })

  it("tags a sampled event for a user inside the sample", () => {
    const id = idSampled("$web_vitals", SAMPLE_RATES.webVitals, true)
    const result = sampleCapture(capture("$web_vitals", { distinct_id: id }))
    expect(result?.properties.sample_rate).toBe(SAMPLE_RATES.webVitals)
  })

  it("drops a sampled event for a user outside the sample", () => {
    const id = idSampled("$web_vitals", SAMPLE_RATES.webVitals, false)
    expect(sampleCapture(capture("$web_vitals", { distinct_id: id }))).toBe(
      null
    )
  })

  it("never drops a failed sign-in step", () => {
    const id = idSampled("auth_step", SAMPLE_RATES.routineAuthStep, false)
    const failed = capture("auth_step", {
      distinct_id: id,
      step: "restore_cache",
      outcome: "failed",
    })
    const routine = capture("auth_step", {
      distinct_id: id,
      step: "restore_cache",
      outcome: "success",
    })
    expect(sampleCapture(failed)).toBe(failed)
    expect(sampleCapture(routine)).toBe(null)
  })

  it("passes on an event an earlier step already dropped", () => {
    expect(sampleCapture(null)).toBe(null)
  })
})
