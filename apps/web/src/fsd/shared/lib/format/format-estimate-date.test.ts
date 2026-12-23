import { describe, expect, it, vi } from "vitest"

import {
  daysUntil,
  formatEstimateDate,
  localIsoDate,
  localToday,
} from "./format-estimate-date"

describe("formatEstimateDate", () => {
  it("formats an ISO completion date as a locale-aware short date", () => {
    expect(formatEstimateDate("2026-10-11", "en")).toBe("Oct 11")
    expect(formatEstimateDate("2026-10-11", "es")).toContain("11")
  })

  it("renders the calendar day it was given, not a zone-shifted one", () => {
    // The regression this helper exists to prevent: the value names a calendar day, so parsing it
    // as a local instant and formatting in the viewer's zone would render Jan 1 as "Dec 31"
    // anywhere behind UTC. Both the `Date.UTC` parse and the formatter's `timeZone: "UTC"` are
    // what make this assertion hold for every viewer, not only one running in UTC.
    expect(formatEstimateDate("2026-01-01", "en")).toBe("Jan 1")
    expect(formatEstimateDate("2026-12-31", "en")).toBe("Dec 31")
  })

  it("returns null rather than an Invalid Date string", () => {
    expect(formatEstimateDate(null, "en")).toBeNull()
    expect(formatEstimateDate(undefined, "en")).toBeNull()
    expect(formatEstimateDate("", "en")).toBeNull()
    expect(formatEstimateDate("not-a-date", "en")).toBeNull()
  })
})

describe("formatEstimateDate full style", () => {
  it("writes the day out with its weekday and year, in UTC", () => {
    expect(formatEstimateDate("2026-01-06", "en-US", "full")).toBe(
      "Tuesday, January 6, 2026"
    )
  })
})

describe("formatEstimateDate shortWithYear style", () => {
  it("adds the year only outside the current one", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 23) })
    try {
      const format = (date: string) =>
        formatEstimateDate(date, "en", "shortWithYear")
      expect(format("2026-12-31")).toBe("Dec 31")
      expect(format("2027-02-22")).toBe("Feb 22, 2027")
    } finally {
      vi.useRealTimers()
    }
  })
})

describe("localIsoDate", () => {
  it("reads the viewer's date, not the UTC one", () => {
    vi.stubEnv("TZ", "America/New_York")
    try {
      expect(localIsoDate(Date.parse("2026-11-08T00:00:00Z"))).toBe(
        "2026-11-07"
      )
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

const isoDay = (date: Date) => date.toISOString().slice(0, 10)

describe("localToday", () => {
  it("is the viewer's day east of UTC before local 08:00, where UTC is still yesterday", () => {
    vi.stubEnv("TZ", "Asia/Shanghai")
    try {
      const today = localToday(new Date("2026-11-25T21:00:00Z"))
      expect(isoDay(today)).toBe("2026-11-26")
      expect(formatEstimateDate(isoDay(today), "en-US")).toBe("Nov 26")
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it("is the viewer's day west of UTC in the evening, where UTC is already tomorrow", () => {
    vi.stubEnv("TZ", "America/Los_Angeles")
    try {
      expect(isoDay(localToday(new Date("2026-11-26T04:00:00Z")))).toBe(
        "2026-11-25"
      )
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it("is UTC midnight, so adding UTC days never crosses a DST change", () => {
    vi.stubEnv("TZ", "Europe/Berlin")
    try {
      expect(localToday(new Date("2026-10-24T12:00:00Z")).toISOString()).toBe(
        "2026-10-24T00:00:00.000Z"
      )
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

describe("daysUntil", () => {
  it("counts whole days to a date, never below zero", () => {
    const today = new Date("2026-10-30T22:15:00Z")
    expect(daysUntil("2026-10-30", today)).toBe(0)
    expect(daysUntil("2026-11-14", today)).toBe(15)
    expect(daysUntil("2026-10-01", today)).toBe(0)
  })

  it("counts calendar days across a year end", () => {
    expect(daysUntil("2027-01-11", new Date(Date.UTC(2026, 11, 7)))).toBe(35)
  })
})
