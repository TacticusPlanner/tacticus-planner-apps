import { describe, expect, it } from "vitest"

import { displayName, raidAccessFlags } from "./raid-access"

const other = {
  playerId: "p-2",
  label: "Varro",
  isCaller: false,
  isFormer: false,
}
const me = { playerId: "p-1", label: "Kaela", isCaller: true, isFormer: false }

describe("raidAccessFlags", () => {
  it.each([
    ["WholeGuild", "wholeGuild", true, true, true, true, false, false],
    ["OwnAndAggregates", "ownAndTotals", false, true, true, true, false, false],
    [
      "GuildAggregates",
      "totalsUnconfirmed",
      false,
      true,
      true,
      false,
      true,
      false,
    ],
    ["Own", "ownOnly", false, false, true, true, false, false],
    ["None", "none", false, false, false, false, false, true],
  ] as const)(
    "%s maps to %s",
    (
      access,
      level,
      seesOthers,
      seesTotals,
      seesAverages,
      seesOwnHits,
      isUnconfirmed,
      noAccess
    ) => {
      expect(raidAccessFlags(access)).toEqual({
        level,
        seesOthers,
        seesNames: seesOthers,
        seesTotals,
        seesAverages,
        seesOwnHits,
        isUnconfirmed,
        noAccess,
      })
    }
  )
})

describe("displayName", () => {
  it("names everyone at Whole guild", () => {
    expect(displayName(other, raidAccessFlags("WholeGuild"))).toMatchObject({
      kind: "named",
      label: "Varro",
    })
  })

  it("names only the caller below Whole guild", () => {
    const flags = raidAccessFlags("OwnAndAggregates")
    expect(displayName(other, flags)).toEqual({ kind: "guildmate" })
    expect(displayName(me, flags)).toMatchObject({
      kind: "named",
      isCaller: true,
    })
    expect(displayName(null, flags)).toEqual({ kind: "guildmate" })
  })

  it("names others below Whole guild when the guild shows names", () => {
    const flags = raidAccessFlags("OwnAndAggregates", true)
    expect(flags.seesOthers).toBe(false)
    expect(displayName(other, flags)).toMatchObject({
      kind: "named",
      label: "Varro",
    })
    expect(displayName(null, flags)).toEqual({ kind: "guildmate" })
    expect(raidAccessFlags("None", true).seesNames).toBe(false)
    // An unconfirmed claim gets aggregates only, names included.
    expect(raidAccessFlags("GuildAggregates", true).seesNames).toBe(false)
  })
})
