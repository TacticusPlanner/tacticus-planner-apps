import { describe, expect, it } from "vitest"

import {
  band,
  fmtCompact,
  fmtDecimal,
  fmtFull,
  fmtHp,
  fmtSignedDecimal,
  fmtSignedPct,
  ratioTo,
  tokensPer10M,
} from "./format"

describe("guild performance formats", () => {
  it("formats damage full and compact", () => {
    expect(fmtFull(2_104_000, "en")).toBe("2,104,000")
    expect(fmtCompact(1_420_000, "en")).toBe("1.42M")
    expect(fmtCompact(412_630_000, "en")).toBe("412.63M")
    expect(fmtFull(null, "en")).toBe("—")
  })

  it("formats HP as a compact pair (spec worked example)", () => {
    expect(fmtHp(18_720_000, 31_000_000, "en")).toBe("18.72M/31.00M")
    expect(fmtHp(2_100_000, 37_500_000, "en")).toBe("2.10M/37.50M")
  })

  it("reads a hit against the average as a signed percent in a band (spec worked example)", () => {
    const ratio = ratioTo(1_850_000, 1_420_000) ?? Number.NaN
    expect(ratio).toBeCloseTo(1.3028, 4)
    expect(fmtSignedPct(ratio, "en")).toBe("+30%")
    expect(band(ratio)).toBe("above")
    expect(fmtSignedPct(ratioTo(2_104_000, 1_420_000), "en")).toBe("+48%")
    expect(fmtSignedPct(0.92, "en")).toBe("−8%")
    expect(fmtSignedPct(null, "en")).toBe("—")
  })

  it("signs a difference by its rounded value, never as −0.00", () => {
    expect(fmtSignedDecimal(0.0399, "en")).toBe("+0.04")
    expect(fmtSignedDecimal(-0.1, "en")).toBe("−0.10")
    expect(fmtSignedDecimal(-0.004, "en")).toBe("0.00")
    expect(fmtSignedDecimal(0.04, "de")).toBe("+0,04")
    expect(fmtSignedDecimal(null, "en")).toBe("—")
  })

  it("puts the band edges at ±20%", () => {
    expect(band(1.2)).toBe("above")
    expect(band(1.19)).toBe("around")
    expect(band(0.81)).toBe("around")
    expect(band(0.8)).toBe("below")
    expect(ratioTo(100, 0)).toBeNull()
  })

  it("computes tokens per 10M HP (spec worked example)", () => {
    const value = tokensPer10M(6 + 2 + 1, 37_500_000)
    expect(value).toBeCloseTo(2.4, 6)
    expect(fmtDecimal(value, 2, "en")).toBe("2.40")
    expect(tokensPer10M(9, null)).toBeNull()
  })
})
