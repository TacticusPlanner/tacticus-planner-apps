import { readGuildWar } from "./guild-war"
import type { LinkGuildWarMap, LinkGuildWarSection } from "./guild-war"
import {
  campaignsSchema,
  liveEventsSchema,
  mowEventComponentSchema,
  onslaughtSchema,
  playerSchema,
} from "./schemas"

/** The `link/sync` request contract version this extractor writes. */
export const LINK_CONTRACT_VERSION = 1

export const linkSectionNames = [
  "incursion",
  "campaigns",
  "onslaught",
  "guildWar",
] as const
export type LinkSectionName = (typeof linkSectionNames)[number]

/** `found`: parsed and ready to send. `absent`: the file has no such part (e.g. no Incursion
 *  between event windows), so the stored values stay. `formatChanged`: the part is there but no
 *  longer matches the schema, usually after a game update; it is not sent. */
export type LinkSectionStatus = "found" | "absent" | "formatChanged"

export type LinkIncursionSection = {
  hash: string
  mows: {
    mowId: string
    tiers: {
      tierIndex: number
      levels: { nodeIndex: number; stars: number }[]
    }[]
  }[]
}

export type LinkCampaignsSection = {
  hash: string
  groups: {
    groupId: string
    battles: { battleIndex: number; stars: number; lightningVictory: boolean }[]
  }[]
}

export type LinkOnslaughtSection = {
  hash: string
  alliances: { alliance: string; highestUnlockedTier: number }[]
}

export type LinkSections = {
  incursion: LinkIncursionSection | null
  campaigns: LinkCampaignsSection | null
  onslaught: LinkOnslaughtSection | null
  /** Without the season, which the app reads from the catalog. */
  guildWar: LinkGuildWarSection | null
}

export type LinkExtraction = {
  /** The in-game name, to warn when the file belongs to another account. */
  playerName: string | null
  sections: LinkSections
  /** Both front lines of the live war, kept on the device only. */
  guildWarMap: LinkGuildWarMap | null
  status: Record<LinkSectionName, LinkSectionStatus>
}

export class LinkFileError extends Error {
  constructor() {
    super("The file is not a Tacticus game file.")
    this.name = "LinkFileError"
  }
}

const onslaughtAlliances = ["Imperial", "Xenos", "Chaos"] as const
const onslaughtMaxTier = 21

type Part<T> = { status: LinkSectionStatus; value: T | null }

const absent = { status: "absent", value: null } as const
const formatChanged = { status: "formatChanged", value: null } as const

const byNumber = (a: number, b: number) => a - b
const byText = (a: string, b: string) => a.localeCompare(b)

function readIncursion(
  file: Record<string, unknown>
): Part<Omit<LinkIncursionSection, "hash">> {
  if (file.liveEvents === undefined) return absent
  const liveEvents = liveEventsSchema.safeParse(file.liveEvents)
  if (!liveEvents.success) return formatChanged

  const components = liveEvents.data.liveEvents
    .flatMap((event) => event.components ?? [])
    .filter((component) => component.type === "MowEvent")
  if (components.length === 0) return absent

  const mows = new Map<string, Map<number, Map<number, number>>>()
  for (const raw of components) {
    const component = mowEventComponentSchema.safeParse(raw)
    if (!component.success) return formatChanged
    for (const progress of component.data.eventProgress) {
      const tiers = mows.get(progress.unitId) ?? new Map()
      mows.set(progress.unitId, tiers)
      progress.tiers.forEach((tier, position) => {
        const tierIndex = tier.tier ?? position
        const levels = tiers.get(tierIndex) ?? new Map<number, number>()
        tiers.set(tierIndex, levels)
        for (const [node, level] of Object.entries(tier.levelsV2 ?? {})) {
          if (!level.stars) continue
          const nodeIndex = Number(node)
          levels.set(
            nodeIndex,
            Math.max(levels.get(nodeIndex) ?? 0, level.stars)
          )
        }
      })
    }
  }

  return {
    status: "found",
    value: {
      mows: [...mows.keys()].toSorted(byText).map((mowId) => {
        const tiers = mows.get(mowId)!
        return {
          mowId,
          tiers: [...tiers.keys()]
            .toSorted(byNumber)
            .map((tierIndex) => {
              const levels = tiers.get(tierIndex)!
              return {
                tierIndex,
                levels: [...levels.keys()]
                  .toSorted(byNumber)
                  .map((nodeIndex) => ({
                    nodeIndex,
                    stars: levels.get(nodeIndex)!,
                  })),
              }
            })
            .filter((tier) => tier.levels.length > 0),
        }
      }),
    },
  }
}

function readCampaigns(
  file: Record<string, unknown>
): Part<Omit<LinkCampaignsSection, "hash">> {
  if (file.campaigns === undefined) return absent
  const campaigns = campaignsSchema.safeParse(file.campaigns)
  if (!campaigns.success) return formatChanged

  const groups = Object.values(campaigns.data.data).flatMap((byGroup) =>
    Object.entries(byGroup).map(([groupId, group]) => ({
      groupId,
      battles: group.campaignLevels.flatMap((level, battleIndex) =>
        level.stars
          ? [
              {
                battleIndex,
                stars: level.stars,
                lightningVictory: level.lightningVictory === true,
              },
            ]
          : []
      ),
    }))
  )
  if (groups.length === 0) return absent
  return {
    status: "found",
    value: { groups: groups.toSorted((a, b) => byText(a.groupId, b.groupId)) },
  }
}

function readOnslaught(
  file: Record<string, unknown>
): Part<Omit<LinkOnslaughtSection, "hash">> {
  if (file.onslaught === undefined) return absent
  const onslaught = onslaughtSchema.safeParse(file.onslaught)
  if (!onslaught.success) return formatChanged

  const alliances: LinkOnslaughtSection["alliances"] = []
  for (const alliance of onslaughtAlliances) {
    const progress = onslaught.data.data[alliance]?.battlesWonProgress
    if (!progress) continue
    const unlocked = Object.entries(progress)
      .filter(([, tier]) => tier.unlocked !== false)
      .map(([tier]) => Number(tier))
    if (unlocked.length === 0) continue
    const highestUnlockedTier = Math.max(...unlocked)
    // A tier past the known 21 means the game changed Onslaught; sending it would be refused.
    if (highestUnlockedTier < 1 || highestUnlockedTier > onslaughtMaxTier) {
      return formatChanged
    }
    alliances.push({ alliance, highestUnlockedTier })
  }
  if (alliances.length === 0) return absent
  return { status: "found", value: { alliances } }
}

/** Hex SHA-256 of the section's canonical JSON (arrays are sorted, so equal progress hashes equal). */
export async function hashSection(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
}

async function withHash<T extends object>(
  part: Part<T>
): Promise<(T & { hash: string }) | null> {
  if (!part.value) return null
  return { hash: await hashSection(part.value), ...part.value }
}

/**
 * Reads the sections out of the text of `user_progression.json`. A section that no longer
 * matches its schema comes back `formatChanged` and the others are still read; text that is not a
 * JSON object throws `LinkFileError`.
 */
export async function extractLinkSections(
  text: string
): Promise<LinkExtraction> {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    throw new LinkFileError()
  }
  if (typeof file !== "object" || file === null || Array.isArray(file)) {
    throw new LinkFileError()
  }
  const record = file as Record<string, unknown>

  const player = playerSchema.safeParse(record.player)
  const playerName = player.success ? player.data.name : null

  const incursion = readIncursion(record)
  const campaigns = readCampaigns(record)
  const onslaught = readOnslaught(record)
  const guildWar = readGuildWar(record, playerName)
  if (
    incursion.status === "absent" &&
    campaigns.status === "absent" &&
    onslaught.status === "absent" &&
    guildWar.status === "absent"
  ) {
    throw new LinkFileError()
  }

  return {
    playerName,
    sections: {
      incursion: await withHash(incursion),
      campaigns: await withHash(campaigns),
      onslaught: await withHash(onslaught),
      guildWar: guildWar.value
        ? {
            hash: await hashSection(guildWar.value.section),
            ...guildWar.value.section,
          }
        : null,
    },
    guildWarMap: guildWar.value?.map ?? null,
    status: {
      incursion: incursion.status,
      campaigns: campaigns.status,
      onslaught: onslaught.status,
      guildWar: guildWar.status,
    },
  }
}
