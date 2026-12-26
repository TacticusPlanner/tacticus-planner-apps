import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { extractLinkSections, LinkFileError } from "./extract"

// Redacted from a real Dec 10 2026 file: only the v1 parts, the player renamed, no ids of people.
const fixtureText = readFileSync(
  new URL("./fixtures/user-progression.redacted.json", import.meta.url),
  "utf8"
)

// Mutations reach deep into the game's shape; the test writes the paths out by hand.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LooseFile = Record<string, any>

function mutated(change: (file: LooseFile) => void): string {
  const file = JSON.parse(fixtureText) as LooseFile
  change(file)
  return JSON.stringify(file)
}

describe("extractLinkSections", () => {
  it("reads all three sections from the fixture", async () => {
    const result = await extractLinkSections(fixtureText)

    expect(result.playerName).toBe("Fixture Player")
    expect(result.status).toEqual({
      incursion: "found",
      campaigns: "found",
      onslaught: "found",
      guildWar: "absent",
    })
    expect(result.guildWarMap).toBeNull()
    expect(result.sections.incursion?.mows).toHaveLength(10)
    expect(result.sections.campaigns?.groups).toHaveLength(16)
    expect(result.sections.onslaught?.alliances).toEqual([
      { alliance: "Imperial", highestUnlockedTier: 18 },
      { alliance: "Xenos", highestUnlockedTier: 17 },
      { alliance: "Chaos", highestUnlockedTier: 19 },
    ])
  })

  it("reads campaign stars and Lightning Victory by battle index", async () => {
    const result = await extractLinkSections(fixtureText)
    const campaign1 = result.sections.campaigns?.groups.find(
      (group) => group.groupId === "campaign1"
    )

    expect(campaign1?.battles[0]).toEqual({
      battleIndex: 0,
      stars: 3,
      lightningVictory: false,
    })
    for (const group of result.sections.campaigns?.groups ?? []) {
      for (const battle of group.battles) {
        expect(battle.stars).toBeGreaterThanOrEqual(1)
        expect(battle.stars).toBeLessThanOrEqual(3)
      }
    }
  })

  it("keeps only starred Incursion nodes, with the first tier as tier 0", async () => {
    const result = await extractLinkSections(fixtureText)
    const battery = result.sections.incursion?.mows.find(
      (mow) => mow.mowId === "astraOrdnanceBattery"
    )

    expect(battery?.tiers[0]?.tierIndex).toBe(0)
    expect(battery?.tiers[0]?.levels.map((level) => level.nodeIndex)).toEqual([
      0, 1, 4, 10, 12, 13, 17, 18, 22, 24,
    ])
  })

  it("hashes equal progress equally whatever the key order", async () => {
    const first = await extractLinkSections(fixtureText)
    const reordered = await extractLinkSections(
      mutated((file) => {
        const onslaught = file.onslaught as { data: Record<string, unknown> }
        onslaught.data = Object.fromEntries(
          Object.entries(onslaught.data).toReversed()
        )
      })
    )

    expect(reordered.sections.onslaught?.hash).toBe(
      first.sections.onslaught?.hash
    )
    expect(first.sections.onslaught?.hash).toMatch(/^[0-9a-f]{64}$/)
  })

  it("changes the hash when progress changes", async () => {
    const first = await extractLinkSections(fixtureText)
    const changed = await extractLinkSections(
      mutated((file) => {
        file.onslaught.data.Imperial.battlesWonProgress["19"] = {
          unlocked: true,
        }
      })
    )

    expect(changed.sections.onslaught?.hash).not.toBe(
      first.sections.onslaught?.hash
    )
    expect(changed.sections.onslaught?.alliances[0]).toEqual({
      alliance: "Imperial",
      highestUnlockedTier: 19,
    })
  })

  it("marks only the changed section when one part changes format", async () => {
    const result = await extractLinkSections(
      mutated((file) => {
        ;(file.onslaught as { data: unknown }).data = []
      })
    )

    expect(result.status.onslaught).toBe("formatChanged")
    expect(result.sections.onslaught).toBeNull()
    expect(result.status.incursion).toBe("found")
    expect(result.status.campaigns).toBe("found")
  })

  it("marks campaigns changed when stars stop being numbers", async () => {
    const result = await extractLinkSections(
      mutated((file) => {
        file.campaigns.data.Standard.campaign1.campaignLevels[0].stars = "three"
      })
    )

    expect(result.status.campaigns).toBe("formatChanged")
    expect(result.sections.campaigns).toBeNull()
  })

  it("marks Onslaught changed when a tier passes the known 21", async () => {
    const result = await extractLinkSections(
      mutated((file) => {
        file.onslaught.data.Chaos.battlesWonProgress["22"] = { unlocked: true }
      })
    )

    expect(result.status.onslaught).toBe("formatChanged")
  })

  it("leaves Incursion absent outside an Incursion window", async () => {
    const result = await extractLinkSections(
      mutated((file) => {
        const liveEvents = file.liveEvents as {
          liveEvents: { components: { type: string }[] }[]
        }
        liveEvents.liveEvents = liveEvents.liveEvents.filter((event) =>
          event.components.every((component) => component.type !== "MowEvent")
        )
      })
    )

    expect(result.status.incursion).toBe("absent")
    expect(result.sections.incursion).toBeNull()
    expect(result.status.campaigns).toBe("found")
  })

  it("marks Incursion changed when its progress changes shape", async () => {
    const result = await extractLinkSections(
      mutated((file) => {
        const liveEvents = file.liveEvents as {
          liveEvents: { components: Record<string, unknown>[] }[]
        }
        liveEvents.liveEvents[0]!.components[0]!.eventProgress = {}
      })
    )

    expect(result.status.incursion).toBe("formatChanged")
  })

  it("reads a file without a player name", async () => {
    const result = await extractLinkSections(
      mutated((file) => {
        delete file.player
      })
    )

    expect(result.playerName).toBeNull()
  })

  it.each([
    ["not JSON", "not json"],
    ["an array", "[]"],
    ["an unrelated object", '{"hello":"world"}'],
  ])("refuses text that is %s", async (_, text) => {
    await expect(extractLinkSections(text)).rejects.toBeInstanceOf(
      LinkFileError
    )
  })
})

describe("redacted fixture", () => {
  it("holds only the parts version 1 reads", () => {
    const file = JSON.parse(fixtureText) as Record<string, unknown>

    expect(Object.keys(file).toSorted()).toEqual([
      "campaigns",
      "liveEvents",
      "onslaught",
      "player",
    ])
    expect(file.player).toEqual({ name: "Fixture Player", powerLevel: 1000 })
  })
})
