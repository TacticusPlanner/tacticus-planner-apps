import type { TFunction } from "i18next"
import { describe, expect, it } from "vitest"

import {
  completionText,
  fitCountText,
  homeProjectFactsText,
  remainingText,
} from "./project-status-text"

// Readable stand-ins for the en strings these facts use.
const STRINGS: Record<
  string,
  (options: Record<string, string | number>) => string
> = {
  "goals.deadlineFit.header.separator": () => " · ",
  "goals.deadlineFit.header.count": (o) => `${o.fit} of ${o.total} fit`,
  "goals.deadlineFit.header.allDone": (o) => `All ${o.count} done`,
  "goals.deadlineFit.header.notEstimated": (o) => `${o.count} not estimated`,
  "goals.project.completionSummary": (o) => `Done by ${o.date}`,
  "goals.project.completionSummaryIn": (o) =>
    `Done by ${o.date} (in ${o.count} ${o.count === 1 ? "day" : "days"})`,
  "goals.project.completionSummaryToday": (o) => `Done by ${o.date} (today)`,
  "goals.project.remaining.energy": (o) => `${o.energy} energy`,
  "goals.project.remaining.upgrades": (o) =>
    `${o.value} ${o.count === 1 ? "upgrade" : "upgrades"} to farm`,
  "goals.project.remaining.none": () => "Nothing left to farm",
  "goals.project.noDate": () => "No date",
  "goals.project.goalCount": (o) => `${o.count} goals`,
}
const t = ((key: string, options: Record<string, string | number> = {}) =>
  STRINGS[key]?.(options) ?? key) as unknown as TFunction

const fit = { fit: 2, total: 4, notEstimated: 0, allDone: false }

// The viewer's day, as `localToday()` gives it: Dec 26 is 19 days away.
const today = new Date(Date.UTC(2026, 11, 7))

describe("fitCountText", () => {
  it("counts the fitting goals, then the unestimated ones", () => {
    expect(fitCountText(t, fit)).toBe("2 of 4 fit")
    expect(fitCountText(t, { ...fit, notEstimated: 1 })).toBe(
      "2 of 4 fit · 1 not estimated"
    )
  })

  it("reads All N done only when every goal is done and estimated", () => {
    expect(fitCountText(t, { ...fit, allDone: true })).toBe("All 4 done")
    expect(fitCountText(t, { ...fit, allDone: true, notEstimated: 1 })).toBe(
      "2 of 4 fit · 1 not estimated"
    )
  })
})

describe("completionText", () => {
  const completion = { completionDate: "2026-12-26", unestimatedGoalCount: 2 }

  it("gives Done by and its day count, then the unestimated count", () => {
    expect(completionText(t, completion, "en-US", { today })).toBe(
      "Done by Dec 26 (in 19 days) · 2 not estimated"
    )
  })

  it("reads today for a date that is today", () => {
    expect(
      completionText(
        t,
        { completionDate: "2026-12-07", unestimatedGoalCount: 0 },
        "en-US",
        { today }
      )
    ).toBe("Done by Dec 7 (today)")
  })

  it("counts one day as singular", () => {
    expect(
      completionText(
        t,
        { completionDate: "2026-12-08", unestimatedGoalCount: 0 },
        "en-US",
        { today }
      )
    ).toBe("Done by Dec 8 (in 1 day)")
  })
})

describe("homeProjectFactsText", () => {
  const completion = { completionDate: "2026-12-26", unestimatedGoalCount: 1 }

  it("puts the fit count first and says the unestimated count once", () => {
    expect(
      homeProjectFactsText(t, {
        goals: 4,
        fit: { ...fit, notEstimated: 1 },
        completion,
        dateLocale: "en-US",
        today,
      })
    ).toBe(
      "2 of 4 fit · 1 not estimated · Done by Dec 26 (in 19 days) · 4 goals"
    )
  })

  it("gives an untargeted project's Done by and goal count", () => {
    expect(
      homeProjectFactsText(t, {
        goals: 4,
        fit: null,
        completion,
        dateLocale: "en-US",
        today,
      })
    ).toBe("Done by Dec 26 (in 19 days) · 1 not estimated · 4 goals")
  })

  it("gives only the goal count before the plan runs or without goals", () => {
    expect(
      homeProjectFactsText(t, {
        goals: 3,
        fit: null,
        completion: null,
        dateLocale: "en-US",
      })
    ).toBe("3 goals")
    expect(
      homeProjectFactsText(t, {
        goals: 0,
        fit: null,
        completion,
        dateLocale: "en-US",
      })
    ).toBe("0 goals")
  })
})

describe("remainingText", () => {
  it("gives the energy and upgrades left, formatted", () => {
    expect(remainingText(t, { energy: 12_400, upgrades: 86 }, "en-US")).toBe(
      "12,400 energy · 86 upgrades to farm"
    )
  })

  it("leaves out a zero figure", () => {
    expect(remainingText(t, { energy: 0, upgrades: 1 }, "en-US")).toBe(
      "1 upgrade to farm"
    )
    expect(remainingText(t, { energy: 300, upgrades: 0 }, "en-US")).toBe(
      "300 energy"
    )
  })

  it("says nothing is left when both are zero", () => {
    expect(remainingText(t, { energy: 0, upgrades: 0 }, "en-US")).toBe(
      "Nothing left to farm"
    )
  })
})
