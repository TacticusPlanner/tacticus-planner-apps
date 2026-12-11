import { describe, expect, it, vi } from "vitest"

import {
  currentRunView,
  syncedRunStatus,
} from "../../ui/legendary-event/current-run-status.fixtures"
import { buildWhatIfSummary, laneWhatIf } from "./what-if.view-model"
import type { WhatIfViewModel } from "./what-if.view-model"

describe("buildWhatIfSummary (REQ-252)", () => {
  it("pairs each row's value before and with the ticks, now and at the end of the run", () => {
    const summary = buildWhatIfSummary({
      battles: 1,
      tokens: 1,
      base: { runStatus: syncedRunStatus, view: currentRunView() },
      whatIf: {
        runStatus: { ...syncedRunStatus, points: 12_600, currency: 460 },
        view: currentRunView({
          run: { endingPoints: 12_700, endingCurrency: 410 },
        }),
      },
    })

    expect(summary.battles).toBe(1)
    expect(summary.endRun).toEqual({ run: 1, unknown: false })
    expect(summary.rows[0]).toEqual({
      key: "points",
      now: { from: 12_413, to: 12_600 },
      end: { from: 12_508, to: 12_700 },
    })
    expect(summary.rows[1]).toEqual({
      key: "currency",
      now: { from: 160, to: 460 },
      end: { from: 110, to: 410 },
    })
    expect(summary.goal).toMatchObject({ kind: "thisRun", step: "unlock" })
  })

  it("has no End of run values without a forecast", () => {
    const loading = { kind: "loading" } as const
    const summary = buildWhatIfSummary({
      battles: 2,
      tokens: 2,
      base: { runStatus: syncedRunStatus, view: loading },
      whatIf: { runStatus: syncedRunStatus, view: loading },
    })

    expect(summary.endRun).toBeNull()
    expect(summary.rows.every((row) => row.end === null)).toBe(true)
    expect(summary.goal).toBeNull()
  })
})

describe("laneWhatIf", () => {
  it("reads and toggles one lane's cells", () => {
    const onToggle = vi.fn()
    const whatIf: WhatIfViewModel = {
      cells: new Set(["beta:3:0"]),
      onToggle,
      onReset: vi.fn(),
      summary: null,
    }
    const beta = laneWhatIf(whatIf, "beta")

    expect(beta.isTicked(3, 0)).toBe(true)
    expect(laneWhatIf(whatIf, "alpha").isTicked(3, 0)).toBe(false)
    beta.onToggle(3, 2, true)
    expect(onToggle).toHaveBeenCalledWith("beta", 3, 2, true)
  })
})
