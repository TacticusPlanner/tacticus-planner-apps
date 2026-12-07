import { campaignDescriptor, campaignIcon } from "@workspace/game-catalog"
import type {
  CampaignBattleStorageModel,
  CampaignDefinitionStorageModel,
  CampaignDescriptor,
} from "@workspace/game-catalog"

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
  icon: string | undefined
  /** In the order the game plays them (challenge battles after the battle that opens them). */
  battles: CampaignBattleStorageModel[]
  /** The factions the campaign lets the player deploy (the same on every battle of a campaign). */
  alliesFactions: readonly string[]
}

/** A battle's drop as its row shows it: the item it can drop, else its first reward that isn't gold. */
export interface CampaignBattleDrop {
  id: string
  /** The chance it drops, 0–1, for a drop that isn't guaranteed. */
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
export function campaignSlug(
  definition: Pick<CampaignDefinitionStorageModel, "groupId" | "releaseType">,
  type: string
): string {
  return definition.releaseType === "event"
    ? `${definition.groupId}-${type.toLowerCase()}`
    : definition.groupId
}

/**
 * Every campaign the catalog describes, one entry per campaign group and tier: the standing
 * campaigns by storyline (Standard, Elite, Mirror, Mirror Elite), then the campaign events by
 * number (Standard, Extremis). A group the catalog can't name is left out.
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

  const sorted: { entry: CampaignLibraryEntry; order: number[] }[] = []
  for (const definition of definitions) {
    for (const type of definition.types) {
      const descriptor = campaignDescriptor(definition.groupId, type)
      const track = battlesByTrack.get(`${definition.groupId}|${type}`)
      if (!descriptor || !track || track.length === 0) continue
      const ordered = track.toSorted((a, b) => a.battleIndex - b.battleIndex)
      const entry: CampaignLibraryEntry = {
        slug: campaignSlug(definition, type),
        groupId: definition.groupId,
        type,
        section: descriptor.isEvent ? "events" : "campaigns",
        descriptor,
        icon: campaignIcon(definition.groupId, type),
        battles: ordered,
        alliesFactions: ordered[0]?.alliesFactions ?? [],
      }
      sorted.push({
        entry,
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
    .map(({ entry }) => entry)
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

/** What a battle drops (see `CampaignBattleDrop`), or undefined for a battle that gives only gold. */
export function battleDrop(
  battle: Pick<CampaignBattleStorageModel, "rewards">
): CampaignBattleDrop | undefined {
  const potential = battle.rewards.potential[0]
  if (potential) {
    return {
      id: potential.id,
      chance: potential.effectiveRate ?? undefined,
    }
  }
  const guaranteed = battle.rewards.guaranteed.find(
    (reward) => reward.id !== "gold"
  )
  return guaranteed
    ? {
        id: guaranteed.id,
        amount: { min: guaranteed.min, max: guaranteed.max },
      }
    : undefined
}

/** The enemy factions a campaign fields across its battles, in order of first appearance. */
export function campaignEnemyFactions(
  battles: readonly Pick<CampaignBattleStorageModel, "enemiesFactions">[]
): string[] {
  return [...new Set(battles.flatMap((battle) => battle.enemiesFactions))]
}
