import { describe, expect, it } from "vitest"
import type { TFunction } from "i18next"

import type { GoalXpEstimate } from "@/entities/goal-farming"

import { estimateDateHint } from "./estimate-date-hint"

const t = ((key: string, values?: { date?: string }) =>
  values?.date
    ? `${key.replace("goals.estimate.xp.", "")} ${values.date}`
    : key.replace("goals.estimate.xp.", "")) as unknown as TFunction

const hint = (xp?: GoalXpEstimate) =>
  estimateDateHint(
    { days: 5, date: "2026-10-11", energyTotal: 10, raidsTotal: 1, xp },
    t,
    "en"
  )
const xpDate = { days: 5, date: "2026-10-11" }

describe("estimateDateHint", () => {
  it("only writes the date out for a goal that needs no XP", () => {
    expect(hint()).toEqual({
      lines: ["Sunday, October 11, 2026"],
      setByXp: false,
    })
  })

  it("lists both days and says when the XP sets the date", () => {
    const materials = { days: 2, date: "2026-10-08" }
    expect(hint({ status: "Dated", ...xpDate, materials })).toEqual({
      lines: ["Sunday, October 11, 2026", "materials Oct 8", "books Oct 11"],
      setByXp: true,
    })
    expect(
      hint({
        status: "Dated",
        days: 2,
        date: "2026-10-08",
        materials: xpDate,
      }).setByXp
    ).toBe(false)
  })

  it("says that nothing but the XP is dated on an Ability goal", () => {
    expect(hint({ status: "Dated", ...xpDate, materials: null })).toEqual({
      lines: ["Sunday, October 11, 2026", "books Oct 11", "onlyXp"],
      setByXp: true,
    })
  })

  it("explains a date that leaves the XP out", () => {
    expect(hint({ status: "NoIncome" }).lines).toContain("NoIncome")
    expect(hint({ status: "Manual" }).lines).toContain("Manual")
  })
})
