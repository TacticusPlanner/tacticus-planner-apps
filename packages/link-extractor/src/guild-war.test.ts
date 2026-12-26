import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { extractLinkSections } from "./extract"

// Scrubbed from a real Dec 11 2026 file: only the parts the reader needs, every player id and name
// replaced (`user-NN`, `A member NN`), the reading player renamed to "Fixture Player".
const fixtureText = readFileSync(
  new URL("./fixtures/guild-war.redacted.json", import.meta.url),
  "utf8"
)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LooseFile = Record<string, any>

function mutated(change: (module: LooseFile, file: LooseFile) => void) {
  const file = JSON.parse(fixtureText) as LooseFile
  change(file.liveEvents.liveEvents[0].modules[0].module, file)
  return JSON.stringify(file)
}

/** The fixture's enemy slot `HQ` half 0 slot 4, which the player beat. */
function hqSlot(module: LooseFile, half: 0 | 1, slot: number): LooseFile {
  for (const row of module.team2.defendingFrontLine.warZones) {
    for (const zone of row) {
      if (zone.warZoneType === "HQ") {
        return zone[half === 0 ? "zonePart1" : "zonePart2"].warZoneSlots[slot]
      }
    }
  }
  throw new Error("no HQ")
}

describe("guild war section", () => {
  it("reads the war, the player's tokens and used units", async () => {
    const result = await extractLinkSections(fixtureText)
    const war = result.sections.guildWar

    expect(result.status.guildWar).toBe("found")
    expect(war).toMatchObject({
      gameWarId: "guild_war_20261211_0140",
      startsOn: "2026-12-10T21:30:00.000Z",
      endsOn: "2026-12-12T09:00:00.000Z",
      battlefieldLevel: 5,
      tokensLeft: 5,
    })
    expect(war?.usedUnitIds).toHaveLength(27)
    expect(war?.hash).toMatch(/^[0-9a-f]{64}$/)
  })

  it("logs a win for every enemy slot the player beat", async () => {
    const result = await extractLinkSections(fixtureText)
    const attacks = result.sections.guildWar?.attacks ?? []

    expect(attacks.map((attack) => attack.key)).toEqual([
      "HQ:0:0",
      "HQ:0:4",
      "HQ:1:1",
      "HQ:1:3",
    ])
    for (const attack of attacks) {
      expect(attack).toMatchObject({
        result: "won",
        zoneId: "HQ",
        row: 3,
        column: 2,
      })
      expect(attack.enemy.boardId).toBe("EC1_09")
      // Every defender is dead; only the battle log tells whether this attack killed it.
      const kills = attack.enemy.characters.map((unit) => unit.killed)
      expect(kills).toEqual(
        kills.map(() => (attack.characters === null ? null : true))
      )
      expect(attack.enemy.buffs).toEqual([
        { id: "EnvArmourSupplies_Regional", count: 1 },
        { id: "EnvDefenderHealthBuff2_Global", count: 2 },
      ])
    }
  })

  it("leaves a defender dead before the logged battle unattributed", async () => {
    const text = mutated((module) => {
      for (const log of module.activityLogs) {
        if (log.type === "battleFinished")
          delete log.defender.units[0].remainingHPBefore
      }
    })
    const result = await extractLinkSections(text)
    const logged = result.sections.guildWar?.attacks.find(
      (attack) => attack.key === "HQ:0:4"
    )
    expect(logged?.enemy.characters.map((unit) => unit.killed)).toEqual([
      null,
      true,
      true,
      true,
      true,
    ])
  })

  it("takes the lineup and lost units from the battle log", async () => {
    const result = await extractLinkSections(fixtureText)
    const attacks = result.sections.guildWar?.attacks ?? []
    const logged = attacks.find((attack) => attack.key === "HQ:0:4")
    const notLogged = attacks.find((attack) => attack.key === "HQ:0:0")

    expect(logged?.characters?.map((unit) => unit.unitId)).toEqual([
      "orksWarboss",
      "astraPrimarisPsy",
      "templHelbrecht",
      "orksBigMek",
      "orksRuntherd",
    ])
    expect(logged?.mow).toEqual({
      unitId: "tauBroadside",
      progressionIndex: 11,
      rank: null,
    })
    expect(logged?.lostUnitIds).toEqual(["astraPrimarisPsy"])
    expect(logged?.attackedAt).toBe("2026-12-11T11:29:52.091Z")
    expect(notLogged?.characters).toBeNull()
    expect(notLogged?.attackedAt).toBeNull()
  })

  it("logs a loss for a logged battle on a slot the player did not beat", async () => {
    const result = await extractLinkSections(
      mutated((module) => {
        hqSlot(module, 0, 4).defeatedByUserId = "user-02"
        // The last defender survived the battle.
        for (const log of module.activityLogs) {
          log.defender.units[4].remainingHPAfter = 100
        }
      })
    )
    const attacks = result.sections.guildWar?.attacks ?? []
    const lost = attacks.filter((attack) => attack.result === "lost")

    expect(attacks.some((attack) => attack.key === "HQ:0:4")).toBe(false)
    expect(lost).toHaveLength(1)
    expect(lost[0]?.key).toMatch(/^HQ:0:4:\d+$/)
    expect(lost[0]?.slot).toBe(4)
    expect(lost[0]?.characters).toHaveLength(5)
    // Kills come from the battle log: alive before the battle, dead after it.
    expect(lost[0]?.enemy.characters.map((unit) => unit.killed)).toEqual([
      true,
      true,
      true,
      true,
      false,
    ])
  })

  it("drops log entries of other kinds instead of the whole war", async () => {
    const result = await extractLinkSections(
      mutated((module) => {
        module.activityLogs.push({ type: "zoneRevealed", createdOn: 1 })
      })
    )

    expect(result.status.guildWar).toBe("found")
    expect(result.sections.guildWar?.attacks).toHaveLength(4)
  })

  it("sends no attacks when the player is not found by name", async () => {
    const result = await extractLinkSections(
      mutated((_module, file) => {
        file.player.name = "Someone else"
      })
    )

    expect(result.sections.guildWar?.attacks).toEqual([])
    expect(result.sections.guildWar?.tokensLeft).toBe(5)
    expect(result.guildWarMap?.youFound).toBe(false)
  })

  it("keeps no player ids or names in what it returns", async () => {
    const result = await extractLinkSections(fixtureText)
    const text = JSON.stringify([result.sections.guildWar, result.guildWarMap])

    expect(text).not.toMatch(/user-\d|member|Fixture guild/)
  })

  it("marks the section changed when the personal state is gone", async () => {
    const result = await extractLinkSections(
      mutated((module) => {
        delete module.personalState
      })
    )

    expect(result.status.guildWar).toBe("formatChanged")
    expect(result.sections.guildWar).toBeNull()
    expect(result.guildWarMap).toBeNull()
  })
})

describe("guild war map", () => {
  it("holds both front lines with the enemy's hidden zones", async () => {
    const { guildWarMap: map } = await extractLinkSections(fixtureText)

    expect(map?.youFound).toBe(true)
    expect(map?.ours.zones).toHaveLength(15)
    expect(map?.ours.zones.every((zone) => zone.revealed)).toBe(true)
    expect(map?.enemy.zones.filter((zone) => !zone.revealed)).toHaveLength(7)
    expect(map?.enemy.zones.find((zone) => !zone.revealed)?.halves).toEqual([])
    expect(map?.boards).toHaveLength(15)
    expect(map?.ours.tokensTotal).toBe(300)
  })

  it("marks the half the player defends and the slots they beat", async () => {
    const { guildWarMap: map } = await extractLinkSections(fixtureText)
    const yours = map?.ours.zones.filter((zone) =>
      zone.halves.some((half) => half.yours)
    )
    const beaten = map?.enemy.zones
      .flatMap((zone) => zone.halves.flatMap((half) => half.slots))
      .filter((slot) => slot.defeatedByYou)

    expect(yours?.map((zone) => zone.zoneType)).toEqual(["Bunker1"])
    expect(beaten).toHaveLength(4)
  })
})
