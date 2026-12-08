// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"

import {
  clearPlanDraft,
  readPlanDraft,
  writePlanDraft,
} from "./plan-draft-storage"

afterEach(() => clearPlanDraft())

describe("plan draft storage (LE audit 4, W1)", () => {
  const draft = {
    eventId: "astarLysander",
    target: "fiveStars" as const,
    horizon: 2 as const,
    ticks: ["snotflogga:D3"],
    economy: { runs: [], showPaidOptions: false },
  }

  it("keeps the target, run, ticks and run inputs across a reload", () => {
    writePlanDraft(draft)
    expect(readPlanDraft("astarLysander")).toEqual(draft)
  })

  it("reads nothing for another event, a cleared draft or bad JSON", () => {
    writePlanDraft(draft)
    expect(readPlanDraft("votanUthar")).toBeNull()
    clearPlanDraft()
    expect(readPlanDraft("astarLysander")).toBeNull()
    sessionStorage.setItem("tp.legendaryEvents.planWizardDraft", "{")
    expect(readPlanDraft("astarLysander")).toBeNull()
  })
})
