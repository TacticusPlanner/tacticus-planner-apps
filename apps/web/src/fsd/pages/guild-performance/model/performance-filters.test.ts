import { describe, expect, it } from "vitest"

import type { GuildRaidFilterRequest } from "@/entities/guild-raid/performance"

import {
  changedFilterCount,
  DEFAULT_FILTER,
  forLevel,
  parseView,
  writeView,
} from "./performance-filters"
import { EMPTY_HIT_FILTERS } from "./hit-filters"

const parse = (query: string, base = DEFAULT_FILTER) =>
  parseView(new URLSearchParams(query), base)

const ONE = "0f8a1c2e-0000-4000-8000-000000000001"
const NINE = "0f8a1c2e-0000-4000-8000-000000000009"

describe("performance view in the URL", () => {
  it("reads nothing as the defaults and writes them back as nothing", () => {
    const view = parse("")

    expect(view).toEqual({
      season: "latest",
      filter: DEFAULT_FILTER,
      hits: EMPTY_HIT_FILTERS,
      player: null,
      excluded: [],
    })
    expect(writeView(view, DEFAULT_FILTER).toString()).toBe("")
  })

  it("round-trips a full view with sorted picks, old encounter and player links becoming list filters", () => {
    const view = parse(
      "season=113&bosses=guildBossAvatarMortarion:Mythic,guildBossAvatarMagnus:Legendary&enc=primes&dmg=bomb&kills=1&player=p-1&encounter=guildBossAvatarMagnus:Legendary"
    )

    expect(view.season).toBe(113)
    expect(view.filter).toEqual({
      bosses: [
        { bossId: "guildBossAvatarMagnus", difficulty: "Legendary" },
        { bossId: "guildBossAvatarMortarion", difficulty: "Mythic" },
      ],
      encounters: "Primes",
      damage: "Bomb",
      kills: "Include",
    })
    expect(writeView(view, DEFAULT_FILTER).toString()).toBe(
      "season=113&bosses=guildBossAvatarMagnus%3ALegendary%2CguildBossAvatarMortarion%3AMythic&enc=primes&dmg=bomb&kills=1&hp=p-1&ht=guildBossAvatarMagnus%3ALegendary"
    )
    expect(changedFilterCount(view.filter, DEFAULT_FILTER)).toBe(4)
  })

  it("keeps an empty pick apart from the automatic one", () => {
    expect(parse("bosses=").filter.bosses).toEqual([])
    expect(writeView(parse("bosses="), DEFAULT_FILTER).toString()).toBe(
      "bosses="
    )
  })

  it("drops values it cannot use", () => {
    const view = parse(
      "season=newest&bosses=Magnus&enc=minions&dmg=nuke&kills=yes"
    )

    expect(view.season).toBe("latest")
    expect(view.filter).toEqual(DEFAULT_FILTER)
    expect(changedFilterCount(view.filter, DEFAULT_FILTER)).toBe(0)
  })

  it("drops object keys that are not filter values", () => {
    expect(parse("enc=toString&dmg=constructor").filter).toEqual(DEFAULT_FILTER)
  })

  it("round-trips Performance's player and sorted, distinct exclusions", () => {
    const view = parse(`pp=p-2&px=${NINE},${ONE},${NINE}`)

    expect((({ player, excluded }) => ({ player, excluded }))(view)).toEqual({
      player: "p-2",
      excluded: [ONE, NINE],
    })
    expect(writeView(view, DEFAULT_FILTER).toString()).toBe(
      `pp=p-2&px=${ONE}%2C${NINE}`
    )
  })

  it("drops malformed excluded ids, which the API would refuse", () => {
    expect(parse(`px=not-a-guid,${ONE},p-1`).excluded).toEqual([ONE])
    expect(parse("px=kraken").excluded).toEqual([])
  })

  it("drops Performance's player and exclusions below Whole guild", () => {
    const view = forLevel(parse(`season=113&pp=p-2&px=${ONE}`), false)

    expect((({ player, excluded }) => ({ player, excluded }))(view)).toEqual({
      player: null,
      excluded: [],
    })
    expect(writeView(view, DEFAULT_FILTER).toString()).toBe("season=113")
    expect(forLevel(parse("pp=p-2"), true).player).toBe("p-2")
  })
})

describe("performance view against the guild's default filters", () => {
  const allEncounters: GuildRaidFilterRequest = {
    ...DEFAULT_FILTER,
    encounters: "All",
  }

  it("reads an omitted key as the guild default and leaves it out of the URL", () => {
    const view = parse("", allEncounters)

    expect(view.filter.encounters).toBe("All")
    expect(writeView(view, allEncounters).toString()).toBe("")
    expect(changedFilterCount(view.filter, allEncounters)).toBe(0)
  })

  it("writes and counts a narrowing to Boss, and Reset goes back to All", () => {
    const narrowed = parse("", allEncounters)
    narrowed.filter = { ...narrowed.filter, encounters: "Boss" }

    expect(writeView(narrowed, allEncounters).toString()).toBe("enc=boss")
    expect(changedFilterCount(narrowed.filter, allEncounters)).toBe(1)

    const reset = parse(
      writeView(
        { ...narrowed, filter: allEncounters },
        allEncounters
      ).toString(),
      allEncounters
    )
    expect(reset.filter.encounters).toBe("All")
  })

  it("keeps the automatic pick and Exclude kills apart from a guild default that differs", () => {
    const custom: GuildRaidFilterRequest = {
      ...DEFAULT_FILTER,
      bosses: [{ bossId: "magnus", difficulty: "Mythic" }],
      kills: "Include",
    }
    const view = parse("", custom)
    expect(view.filter).toEqual(custom)

    const automatic = { ...view, filter: DEFAULT_FILTER }
    const query = writeView(automatic, custom).toString()
    expect(query).toBe("bosses=auto&kills=0")
    expect(parse(query, custom).filter).toEqual(DEFAULT_FILTER)
    expect(changedFilterCount(DEFAULT_FILTER, custom)).toBe(2)
  })
})
