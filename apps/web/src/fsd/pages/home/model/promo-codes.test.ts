import { describe, expect, it } from "vitest"

import {
  HOME_PROMO_CODES,
  isPromoCodeActive,
  parseDismissedPromoCodes,
  visiblePromoCodes,
} from "./promo-codes"

describe("promo codes", () => {
  const promo = { code: "TEST", lastDay: new Date(2026, 11, 13) }

  it("shows ZAPSPLANNA through 13 December", () => {
    const zaps = HOME_PROMO_CODES.find((entry) => entry.code === "ZAPSPLANNA")
    expect(zaps?.lastDay).toEqual(new Date(2026, 11, 13))
  })

  it("is active through its last day and gone the next day", () => {
    expect(isPromoCodeActive(promo, new Date(2026, 11, 13, 23, 59))).toBe(true)
    expect(isPromoCodeActive(promo, new Date(2026, 11, 14))).toBe(false)
  })

  it("stays active without a last day", () => {
    expect(isPromoCodeActive({ code: "OPEN" }, new Date(2030, 0, 1))).toBe(true)
  })

  it("leaves out dismissed and expired codes", () => {
    const codes = [promo, { code: "OPEN" }, { code: "GONE" }]
    expect(
      visiblePromoCodes(codes, ["GONE"], new Date(2026, 11, 10)).map(
        (entry) => entry.code
      )
    ).toEqual(["TEST", "OPEN"])
    expect(
      visiblePromoCodes(codes, [], new Date(2026, 11, 14)).map(
        (entry) => entry.code
      )
    ).toEqual(["OPEN", "GONE"])
  })

  it("reads anything but a list of strings as nothing dismissed", () => {
    expect(parseDismissedPromoCodes(undefined)).toEqual([])
    expect(parseDismissedPromoCodes(true)).toEqual([])
    expect(parseDismissedPromoCodes(["A", 1, "B"])).toEqual(["A", "B"])
  })
})
