import { campaignDescriptor, campaignIcon } from "@workspace/game-catalog"
import type {
  CampaignBattleStorageModel,
  CampaignDefinitionStorageModel,
  CampaignDescriptor,
  GameIcon,
} from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"

/** The Library's Campaigns list. */
export const CAMPAIGNS_PATH = "/library/campaigns"

/** A campaign's page, optionally with one of its battles open (`?battle=`). */
export function campaignPath(slug: string, battleId?: string): string {
  const path = `${CAMPAIGNS_PATH}/${encodeURIComponent(slug)}`
  return battleId
    ? `${path}?${new URLSearchParams({ battle: battleId }).toString()}`
    : path
}

/** The two parts of the Campaigns list: the standing campaigns, then the campaign events. */
export type CampaignLibrarySection = "campaigns" | "events"

/** One campaign as the Library lists it: a campaign group at one tier, with its battles in order. */
export interface CampaignLibraryEntry {
  /** The URL segment: the group id for a standing campaign (`campaign1`, `eliteMirror2`), the group
   *  id and tier for a campaign event (`eventCampaign4-extremis`). */
  slug: string
  groupId: string
  type: string
  section: CampaignLibrarySection
  descriptor: CampaignDescriptor
  icon: GameIcon | undefined
  /** In the order the game plays them (challenge battles after the battle that opens them). */
  battles: CampaignBattleStorageModel[]
  /** The factions the campaign lets the player deploy (the same on every battle of a campaign). */
  alliesFactions: readonly string[]
  /** The energy its battles cost (see `campaignEnergy`). */
  energyCost: number | undefined
}

/** A battle's drop as its row shows it: the item it can drop, else its first reward that isn't gold. */
export interface CampaignBattleDrop {
  id: string
  /** The chance it drops, 0–1, for a drop that isn't guaranteed; with `amount`, the chance of one
   *  more on top of the guaranteed amount (Elite battles list the item in both). */
  chance?: number
  /** How many a guaranteed reward gives ("15" shards). */
  amount?: { min: number; max: number }
}

// A storyline's four campaigns in the order the game opens them, then each event's two tiers.
const TYPE_ORDER = ["Standard", "Elite", "Mirror", "EliteMirror", "Extremis"]

const typeRank = (type: string) => {
  const index = TYPE_ORDER.indexOf(type)
  return index === -1 ? TYPE_ORDER.length : index
}

/** A group's storyline or event number (`campaign1`, `eliteMirror2`, `eventCampaign4`). */
const groupNumber = (groupId: string) =>
  Number(/\d+$/.exec(groupId)?.[0] ?? Number.MAX_SAFE_INTEGER)

/** The URL segment of a campaign (see `CampaignLibraryEntry.slug`). */
function campaignSlug(
  definition: Pick<CampaignDefinitionStorageModel, "groupId" | "releaseType">,
  type: string
): string {
  return definition.releaseType === "event"
    ? `${definition.groupId}-${type.toLowerCase()}`
    : definition.groupId
}

/** A campaign the catalog names, before its battles are attached: what navigation search lists. */
export type CampaignListing = Omit<
  CampaignLibraryEntry,
  "battles" | "alliesFactions" | "energyCost"
>

/**
 * Every campaign the catalog names, one per campaign group and tier: the standing campaigns by
 * storyline (Standard, Elite, Mirror, Mirror Elite), then the campaign events by number (Standard,
 * Extremis). A group the catalog can't name is left out.
 */
export function listCampaigns(
  definitions: readonly CampaignDefinitionStorageModel[]
): CampaignListing[] {
  const sorted: { listing: CampaignListing; order: number[] }[] = []
  for (const definition of definitions) {
    for (const type of definition.types) {
      const descriptor = campaignDescriptor(definition.groupId, type)
      if (!descriptor) continue
      sorted.push({
        listing: {
          slug: campaignSlug(definition, type),
          groupId: definition.groupId,
          type,
          section: descriptor.isEvent ? "events" : "campaigns",
          descriptor,
          icon: campaignIcon(definition.groupId, type),
        },
        order: [
          Number(descriptor.isEvent),
          groupNumber(definition.groupId),
          typeRank(type),
        ],
      })
    }
  }
  return sorted
    .toSorted((a, b) => compareOrder(a.order, b.order))
    .map(({ listing }) => listing)
}

/**
 * Every campaign (see `listCampaigns`) with its battles, in the order the game plays them. A
 * campaign with no battles in the catalog is left out.
 */
export function buildCampaignLibrary(
  definitions: readonly CampaignDefinitionStorageModel[],
  battles: readonly CampaignBattleStorageModel[]
): CampaignLibraryEntry[] {
  const battlesByTrack = new Map<string, CampaignBattleStorageModel[]>()
  for (const battle of battles) {
    const key = `${battle.campaignGroupId}|${battle.type}`
    const track = battlesByTrack.get(key)
    if (track) track.push(battle)
    else battlesByTrack.set(key, [battle])
  }

  return listCampaigns(definitions).flatMap((listing) => {
    const track = battlesByTrack.get(`${listing.groupId}|${listing.type}`)
    if (!track || track.length === 0) return []
    const ordered = track.toSorted((a, b) => a.battleIndex - b.battleIndex)
    return [
      {
        ...listing,
        battles: ordered,
        alliesFactions: ordered[0]?.alliesFactions ?? [],
        energyCost: campaignEnergy(ordered),
      },
    ]
  })
}

/** Compares two sort keys part by part. */
function compareOrder(a: readonly number[], b: readonly number[]): number {
  for (const [index, value] of a.entries()) {
    const difference = value - (b[index] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}

/** The node a battle shows: its number, with a "B" for a campaign event's challenge battle. */
export function battleNode(
  battle: Pick<CampaignBattleStorageModel, "nodeNumber" | "challenge">
): string {
  return `${battle.nodeNumber}${battle.challenge ? "B" : ""}`
}

/** How the game frames a battle's node on its campaign map. */
export type BattleNodeKind =
  "standard" | "boss" | "elite" | "eliteBoss" | "challenge"

// The map types the game draws with its spiky elite ring.
const ELITE_TYPES = new Set(["Elite", "EliteMirror", "Extremis"])

/**
 * A battle's node frame: a campaign event's challenge battle has its own (red) frame; otherwise an
 * Elite, Mirror Elite or Extremis battle has the spiky elite ring and any other the round one, each
 * with a boss's decoration (wings, laurels) when the game names a boss for it.
 */
export function battleNodeKind(
  battle: Pick<CampaignBattleStorageModel, "type" | "challenge" | "boss">
): BattleNodeKind {
  if (battle.challenge) return "challenge"
  const boss = Boolean(battle.boss)
  if (ELITE_TYPES.has(battle.type)) return boss ? "eliteBoss" : "elite"
  return boss ? "boss" : "standard"
}

/**
 * The energy a campaign's battles cost: the cost most of them share (every battle of a campaign
 * costs the same, except the tutorial battles that open Indomitus). A battle that costs something
 * else shows its own cost.
 */
export function campaignEnergy(
  battles: readonly Pick<CampaignBattleStorageModel, "energyCost">[]
): number | undefined {
  const counts = new Map<number, number>()
  for (const { energyCost } of battles) {
    counts.set(energyCost, (counts.get(energyCost) ?? 0) + 1)
  }
  let best: { cost: number; count: number } | undefined
  for (const [cost, count] of counts) {
    if (!best || count > best.count) best = { cost, count }
  }
  return best?.cost
}

/** What a battle drops (see `CampaignBattleDrop`), or undefined for a battle that gives only gold. */
export function battleDrop(
  battle: Pick<CampaignBattleStorageModel, "rewards">
): CampaignBattleDrop | undefined {
  const guaranteedRewards = battle.rewards.guaranteed.filter(
    (reward) => reward.id !== "gold"
  )
  const potential = battle.rewards.potential[0]
  if (potential) {
    const chance = potential.effectiveRate ?? undefined
    // An Elite battle guarantees the item and can drop one more: show both, not just the chance.
    const guaranteed = guaranteedRewards.find(
      (reward) => reward.id === potential.id
    )
    return guaranteed
      ? {
          id: potential.id,
          amount: { min: guaranteed.min, max: guaranteed.max },
          chance,
        }
      : { id: potential.id, chance }
  }
  const guaranteed = guaranteedRewards[0]
  return guaranteed
    ? {
        id: guaranteed.id,
        amount: { min: guaranteed.min, max: guaranteed.max },
      }
    : undefined
}

/** A battle row shows this many enemy types, then a "+N" count. */
const ENEMIES_SHOWN = 3

/**
 * The enemy types a battle row shows and how many it leaves to a "+N" count: the first 3, or all of
 * them when only one more would be hidden (a "+1" takes the place of the portrait it stands for).
 */
export function visibleEnemies<T>(enemies: readonly T[]): {
  shown: readonly T[]
  hidden: number
} {
  if (enemies.length <= ENEMIES_SHOWN + 1) return { shown: enemies, hidden: 0 }
  return {
    shown: enemies.slice(0, ENEMIES_SHOWN),
    hidden: enemies.length - ENEMIES_SHOWN,
  }
}

/** A run of a campaign's battles that share a rarity cap (`rarityCap` undefined outside events). */
export interface CampaignBattleSection<T> {
  rarityCap: Rarity | undefined
  battles: T[]
}

/**
 * A campaign's battles split where their rarity cap changes, in play order: a campaign event's
 * Standard track gives Common, Uncommon and Rare sections, Extremis Epic, Legendary and Mythic. A
 * campaign without caps (storylines, or a catalog served before the API had them) is one section.
 */
export function battleSections<T extends { rarityCap?: Rarity | null }>(
  battles: readonly T[]
): CampaignBattleSection<T>[] {
  const sections: CampaignBattleSection<T>[] = []
  for (const battle of battles) {
    const rarityCap = battle.rarityCap ?? undefined
    const last = sections.at(-1)
    if (last !== undefined && last.rarityCap === rarityCap)
      last.battles.push(battle)
    else sections.push({ rarityCap, battles: [battle] })
  }
  return sections
}
