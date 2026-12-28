import { QueryClient } from "@tanstack/react-query"
import type { LinkExtraction, LinkGuildWarMap } from "@workspace/link-extractor"
import { beforeEach, describe, expect, it, vi } from "vitest"

const saveLinkWarMap = vi.fn()
vi.mock("@/entities/guild-war/war", () => ({
  guildWarsQueryKey: ["guild-wars"],
  saveLinkWarMap: (...args: unknown[]) => saveLinkWarMap(...args),
}))

const postLinkSync = vi.fn()
vi.mock("@/entities/player-data-override", () => ({
  playerDataOverrideKey: ["player-data-overrides"],
  postLinkSync: (...args: unknown[]) => postLinkSync(...args),
}))

const getDatasetRecords = vi.fn()
vi.mock("@workspace/game-catalog/queries", () => ({
  getDatasetRecords: (...args: unknown[]) => getDatasetRecords(...args),
}))

vi.mock("@/shared/lib", () => ({ reportError: vi.fn() }))

import type { LinkSectionOutcome } from "./link-sync"
import { afterGameFileSent, sendGameFile } from "./link-sync-run"

const map = {
  gameWarId: "guild_war_20261211_0140",
  startsOn: "2026-12-10T21:30:00.000Z",
  boards: [{ zoneType: "HQ", boardId: "EC1_09", spawnPointsSet: 1 }],
} as LinkGuildWarMap

const guildWar = {
  hash: "g".repeat(64),
  gameWarId: "guild_war_20261211_0140",
  startsOn: "2026-12-10T21:30:00.000Z",
  endsOn: "2026-12-12T09:00:00.000Z",
  battlefieldLevel: 5,
  tokensLeft: 5,
  usedUnitIds: [],
  attacks: [],
}

const extraction: LinkExtraction = {
  playerName: "Fixture Player",
  sections: { incursion: null, campaigns: null, onslaught: null, guildWar },
  guildWarMap: map,
  status: {
    incursion: "absent",
    campaigns: "absent",
    onslaught: "absent",
    guildWar: "found",
  },
}

const file = {
  extraction,
  source: "link" as const,
  linkVersion: "0.1.2",
  fileWrittenAt: "2026-12-11T10:00:00Z",
}

const warOutcome = (kind: LinkSectionOutcome["kind"]): LinkSectionOutcome[] => [
  { section: "guildWar", kind, written: 0, skipped: 0 },
]

beforeEach(() => vi.clearAllMocks())

describe("afterGameFileSent", () => {
  it("keeps the war map of a file the API took", async () => {
    await afterGameFileSent(file, warOutcome("updated"), new QueryClient())

    expect(saveLinkWarMap).toHaveBeenCalledWith({
      map,
      fileWrittenAt: file.fileWrittenAt,
    })
  })

  it("keeps the newer map when the file is older than the war's last sync", async () => {
    await afterGameFileSent(
      file,
      warOutcome("olderThanLastSync"),
      new QueryClient()
    )

    expect(saveLinkWarMap).not.toHaveBeenCalled()
  })
})

describe("sendGameFile", () => {
  it("sends the war with the season whose map pool holds its boards", async () => {
    getDatasetRecords.mockImplementation(async (dataset: string) =>
      dataset === "guild-war"
        ? [{ id: "guildWarSeasonC", maps: [{ boardId: "EC1_09" }] }]
        : []
    )
    postLinkSync.mockResolvedValue({
      syncedAt: "2026-12-11T10:01:00Z",
      revision: 1,
      sections: {
        incursion: null,
        campaigns: null,
        onslaught: null,
        guildWar: { status: "updated", written: 0, skipped: 0 },
      },
    })

    const outcomes = await sendGameFile(file)

    expect(postLinkSync.mock.calls[0]?.[0].sections.guildWar.seasonId).toBe(
      "guildWarSeasonC"
    )
    expect(outcomes?.find((o) => o.section === "guildWar")?.kind).toBe(
      "updated"
    )
  })

  it("leaves the war out when no season fits", async () => {
    getDatasetRecords.mockResolvedValue([])
    postLinkSync.mockResolvedValue({
      syncedAt: "2026-12-11T10:01:00Z",
      revision: 1,
      sections: {
        incursion: null,
        campaigns: null,
        onslaught: null,
        guildWar: null,
      },
    })

    const outcomes = await sendGameFile(file)

    expect(postLinkSync.mock.calls[0]?.[0].sections.guildWar).toBeNull()
    expect(outcomes?.find((o) => o.section === "guildWar")?.kind).toBe("absent")
  })

  it("is null when the upload fails", async () => {
    getDatasetRecords.mockResolvedValue([])
    postLinkSync.mockRejectedValue(new Error("offline"))

    expect(await sendGameFile(file)).toBeNull()
  })
})
