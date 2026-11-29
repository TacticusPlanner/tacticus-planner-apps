import { describe, expect, it } from "vitest"

import {
  changedFilterCount,
  DEFAULT_FILTER,
  parseView,
  writeView,
} from "./performance-filters"

const parse = (query: string) => parseView(new URLSearchParams(query))

describe("performance view in the URL", () => {
  it("reads nothing as the defaults and writes them back as nothing", () => {
    const view = parse("")

    expect(view).toEqual({
      season: "latest",
      filter: DEFAULT_FILTER,
      player: null,
      encounter: null,
    })
    expect(writeView(view).toString()).toBe("")
  })

  it("round-trips a full view with sorted picks", () => {
    const view = parse(
      "season=113&bosses=guildBossAvatarMortarion:Mythic,guildBossAvatarMagnus:Legendary&enc=all&dmg=bomb&kills=1&player=p-1&encounter=guildBossAvatarMagnus:Legendary"
    )

    expect(view.season).toBe(113)
    expect(view.filter).toEqual({
      bosses: [
        { bossId: "guildBossAvatarMagnus", difficulty: "Legendary" },
        { bossId: "guildBossAvatarMortarion", difficulty: "Mythic" },
      ],
      encounters: "All",
      damage: "Bomb",
      kills: "Include",
    })
    expect(writeView(view).toString()).toBe(
      "season=113&bosses=guildBossAvatarMagnus%3ALegendary%2CguildBossAvatarMortarion%3AMythic&enc=all&dmg=bomb&kills=1&player=p-1&encounter=guildBossAvatarMagnus%3ALegendary"
    )
    expect(changedFilterCount(view.filter)).toBe(4)
  })

  it("keeps an empty pick apart from the automatic one", () => {
    expect(parse("bosses=").filter.bosses).toEqual([])
    expect(writeView(parse("bosses=")).toString()).toBe("bosses=")
  })

  it("drops values it cannot use", () => {
    const view = parse(
      "season=newest&bosses=Magnus&enc=minions&dmg=nuke&kills=yes"
    )

    expect(view.season).toBe("latest")
    expect(view.filter).toEqual(DEFAULT_FILTER)
    expect(changedFilterCount(view.filter)).toBe(0)
  })
})
