import { describe, expect, it } from "vitest"
import type { LinkExtraction } from "@workspace/link-extractor"

import {
  buildLinkSyncRequest,
  hasSectionsToSend,
  isOtherAccount,
  summarizeLinkSync,
} from "./link-sync"

const extraction: LinkExtraction = {
  playerName: "Fixture Player",
  sections: {
    incursion: null,
    campaigns: {
      hash: "c".repeat(64),
      groups: [
        {
          groupId: "campaign1",
          battles: [{ battleIndex: 0, stars: 2, lightningVictory: false }],
        },
      ],
    },
    onslaught: {
      hash: "o".repeat(64),
      alliances: [{ alliance: "Imperial", highestUnlockedTier: 18 }],
    },
    guildWar: null,
  },
  guildWarMap: null,
  status: {
    incursion: "absent",
    campaigns: "found",
    onslaught: "found",
    guildWar: "absent",
  },
}

const guildWar = {
  hash: "g".repeat(64),
  gameWarId: "guild_war_20261211_0140",
  startsOn: "2026-12-10T21:30:00.000Z",
  endsOn: "2026-12-12T09:00:00.000Z",
  battlefieldLevel: 5,
  tokensLeft: 5,
  usedUnitIds: ["ultraCalgar"],
  attacks: [],
}

describe("buildLinkSyncRequest", () => {
  it("sends the parsed sections with the file's metadata", () => {
    expect(
      buildLinkSyncRequest(extraction, {
        source: "link",
        linkVersion: "0.1.0",
        fileWrittenAt: "2026-12-10T10:00:00Z",
      })
    ).toEqual({
      contractVersion: 1,
      source: "link",
      linkVersion: "0.1.0",
      fileWrittenAt: "2026-12-10T10:00:00Z",
      sections: extraction.sections,
    })
  })

  it("sends the Guild War with the season read for it, and leaves it out without one", () => {
    const withWar = {
      ...extraction,
      sections: { ...extraction.sections, guildWar },
    }
    const meta = {
      source: "link" as const,
      linkVersion: "0.1.0",
      fileWrittenAt: "2026-12-10T10:00:00Z",
    }

    expect(
      buildLinkSyncRequest(withWar, {
        ...meta,
        guildWarSeasonId: "guildWarSeasonC",
      }).sections.guildWar
    ).toEqual({ ...guildWar, seasonId: "guildWarSeasonC" })
    expect(buildLinkSyncRequest(withWar, meta).sections.guildWar).toBeNull()
  })
})

describe("hasSectionsToSend", () => {
  it("is false when every section is absent or changed", () => {
    expect(hasSectionsToSend(extraction)).toBe(true)
    expect(
      hasSectionsToSend({
        ...extraction,
        sections: {
          incursion: null,
          campaigns: null,
          onslaught: null,
          guildWar: null,
        },
      })
    ).toBe(false)
  })
})

describe("summarizeLinkSync", () => {
  it("uses the API result for sent sections and the file status for the rest", () => {
    const outcomes = summarizeLinkSync(
      {
        ...extraction,
        status: { ...extraction.status, incursion: "formatChanged" },
      },
      {
        syncedAt: "2026-12-10T12:00:00Z",
        revision: 4,
        sections: {
          incursion: null,
          campaigns: { status: "updated", written: 1, skipped: 0 },
          onslaught: { status: "unchanged", written: 0, skipped: 0 },
          guildWar: { status: "updated", written: 3, skipped: 1 },
        },
      }
    )

    expect(outcomes).toEqual([
      { section: "incursion", kind: "formatChanged", written: 0, skipped: 0 },
      { section: "campaigns", kind: "updated", written: 1, skipped: 0 },
      { section: "onslaught", kind: "unchanged", written: 0, skipped: 0 },
      { section: "guildWar", kind: "updated", written: 3, skipped: 1 },
    ])
  })

  it("lists absent sections when nothing was sent", () => {
    expect(
      summarizeLinkSync(extraction, null).map((outcome) => outcome.kind)
    ).toEqual(["absent", "absent", "absent", "absent"])
  })
})

describe("isOtherAccount", () => {
  it("compares names without case or outer spaces", () => {
    expect(isOtherAccount("Fixture Player", " fixture player ")).toBe(false)
    expect(isOtherAccount("Fixture Player", "Someone Else")).toBe(true)
  })

  it("is false when either name is unknown", () => {
    expect(isOtherAccount(null, "Someone Else")).toBe(false)
    expect(isOtherAccount("Fixture Player", null)).toBe(false)
  })
})
