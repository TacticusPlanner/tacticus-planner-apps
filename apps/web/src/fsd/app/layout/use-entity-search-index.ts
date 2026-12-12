import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import {
  equipmentLayeredIcon,
  upgradeLayeredIcon,
  characterIcon,
  mowIcon,
  raidBossPortrait,
} from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"

import {
  buildNpcGroups,
  npcPortraitSrc,
  portraitVariationOf,
} from "@/entities/npc"
import { unitDisplayName } from "@/entities/raid-boss"
import { campaignPath, listCampaigns } from "@/pages/library"
import { useCampaignDisplay } from "@/shared/lib"
import { useCatalogDataset, firstRecord } from "@/shared/local-data"

import {
  factionEntities,
  itemSearchPath,
  upgradeSearchPath,
} from "./entity-search"
import type { SearchEntity } from "./entity-search"

// Namespaces that hold entity names, loaded on demand: the palette mounts on open, so a cold
// namespace must not suspend it. Until they arrive, names fall back to the catalog's English ones.
const NAME_NAMESPACES = [
  "characters",
  "mows",
  "npcs",
  "raidBosses",
  "unitSearchNames",
  "equipmentItems",
  "upgrades",
  "factions",
] as const

/** The catalog's label for an upgrade slot with no material yet; the palette leaves these out. */
const PLACEHOLDER_UPGRADE_LABEL = "Coming soon"

/**
 * Every game entity navigation search can open, built from the synced catalog: the factions of the
 * characters, Machines of War and NPCs (each with its emblem, opening Library › Characters
 * filtered to it), characters,
 * Machines of War, NPCs (one per name, as the NPC Library lists them), guild raid bosses and primes,
 * campaigns (one per tier, as the Campaigns Library lists them), items, upgrade materials, and when
 * `withLegendaryEvents` Legendary Events.
 * An item opens My game › Items searched for it when `withMyItems` (signed in), else Library ›
 * Items; a material opens My game › Inventory › Upgrades searched for it when `withInventory`, else
 * its details on Library › Upgrades. A dataset that has not
 * synced yet adds nothing.
 */
export function useEntitySearchIndex({
  withLegendaryEvents,
  withMyItems = false,
  withInventory = false,
}: {
  withLegendaryEvents: boolean
  withMyItems?: boolean
  withInventory?: boolean
}): SearchEntity[] {
  const { t } = useTranslation(NAME_NAMESPACES, { useSuspense: false })
  // The faction rows' unit counts; `common` is loaded with the app shell.
  const { t: tCommon } = useTranslation("common")
  // Campaign names are composed from the `campaigns` namespace, which has no catalog fallback, so
  // campaigns join the index once it has loaded.
  const campaignDisplay = useCampaignDisplay({ useSuspense: false })
  const campaignLabel = campaignDisplay.ready
    ? campaignDisplay.fullLabel
    : undefined
  const characters = useCatalogDataset("characters")
  const mows = useCatalogDataset("mows")
  const npcs = useCatalogDataset("npcs")
  const raidBosses = useCatalogDataset("raid-bosses", firstRecord)
  const lres = useCatalogDataset("lres")
  const campaigns = useCatalogDataset("campaign-definitions")
  const equipment = useCatalogDataset("equipment")
  const upgrades = useCatalogDataset("upgrades")

  const characterRecords =
    characters.status === "ready" ? characters.data : undefined
  const mowRecords = mows.status === "ready" ? mows.data : undefined
  const npcRecords = npcs.status === "ready" ? npcs.data : undefined
  const bossPayload =
    raidBosses.status === "ready" ? raidBosses.data : undefined
  const campaignRecords =
    campaigns.status === "ready" ? campaigns.data : undefined
  const lreRecords =
    withLegendaryEvents && lres.status === "ready" ? lres.data : undefined
  const itemRecords = equipment.status === "ready" ? equipment.data : undefined
  const upgradeRecords = upgrades.status === "ready" ? upgrades.data : undefined

  return useMemo(() => {
    const searchNames = (id: string): readonly string[] => {
      const names: unknown = t(`unitSearchNames:${id}`, {
        returnObjects: true,
        defaultValue: [],
      })
      return Array.isArray(names) ? (names as string[]) : []
    }
    const characterName = (id: string, fallback: string) =>
      t(`characters:${id}`, { defaultValue: fallback })
    const characterNames = new Map(
      (characterRecords ?? []).map((record) => [record.id, record.name])
    )

    const entities: SearchEntity[] = []
    for (const record of characterRecords ?? []) {
      entities.push({
        kind: "characters",
        id: record.id,
        name: characterName(record.id, record.name),
        searchNames: searchNames(record.id),
        to: `/library/characters/${record.id}`,
        iconSrc: characterIcon(record.id),
        factionId: record.faction,
      })
    }
    for (const record of mowRecords ?? []) {
      entities.push({
        kind: "mows",
        id: record.id,
        name: t(`mows:${record.id}`, { defaultValue: record.name }),
        searchNames: searchNames(record.id),
        to: `/library/machines-of-war/${record.id}`,
        iconSrc: mowIcon(record.id),
        factionId: record.faction,
      })
    }
    for (const group of buildNpcGroups(npcRecords ?? [])) {
      const variationId = portraitVariationOf(group)
      entities.push({
        kind: "npcs",
        id: group.id,
        name: t(`npcs:${group.defaultVariationId}`, {
          defaultValue: group.name,
        }),
        searchNames: [],
        to: `/library/npcs/${group.id}`,
        iconSrc: npcPortraitSrc(variationId, group.characterId),
        factionId: group.factionId,
      })
    }
    entities.unshift(
      ...factionEntities(
        entities,
        (id, fallback) => t(`factions:${id}`, { defaultValue: fallback }),
        (kind, count) => tCommon(`nav.factionSearch.${kind}`, { count })
      )
    )
    for (const unit of [
      ...(bossPayload?.bosses ?? []),
      ...(bossPayload?.primes ?? []),
    ]) {
      entities.push({
        kind: "raidBosses",
        id: unit.unitSetId,
        name: t(`raidBosses:${unit.unitSetId}`, {
          defaultValue: unitDisplayName(unit.unitSetId),
        }),
        searchNames: [],
        to: `/library/raid-bosses/${unit.unitSetId}`,
        iconSrc: raidBossPortrait(unit.unitSetId),
      })
    }
    if (campaignLabel) {
      for (const campaign of listCampaigns(campaignRecords ?? [])) {
        entities.push({
          kind: "campaigns",
          id: campaign.slug,
          name: campaignLabel(campaign.descriptor),
          searchNames: [],
          to: campaignPath(campaign.slug),
          iconSrc: campaign.icon,
        })
      }
    }
    for (const record of lreRecords ?? []) {
      entities.push({
        kind: "legendaryEvents",
        id: record.id,
        // An LE is named after its legendary character.
        name: characterName(
          record.id,
          characterNames.get(record.id as UnitId) ?? record.name
        ),
        searchNames: searchNames(record.id),
        to: `/legendary-events/${record.id}`,
        iconSrc: characterIcon(record.id as UnitId),
      })
    }
    for (const record of itemRecords ?? []) {
      const name = t(`equipmentItems:${record.id}`, {
        defaultValue: record.name,
      })
      entities.push({
        kind: "items",
        id: record.id,
        name,
        searchNames: [],
        to: itemSearchPath(name, withMyItems),
        iconSrc: equipmentLayeredIcon(record.id, {
          rarity: record.rarity,
          isRelic: record.isRelic,
        }),
      })
    }
    for (const record of upgradeRecords ?? []) {
      if (record.label === PLACEHOLDER_UPGRADE_LABEL) continue
      const name = t(`upgrades:${record.id}`, { defaultValue: record.label })
      entities.push({
        kind: "upgrades",
        id: record.id,
        name,
        searchNames: [],
        to: upgradeSearchPath(name, record.id, withInventory),
        iconSrc: upgradeLayeredIcon(record.id, {
          rarity: record.rarity,
          crafted: record.craftable,
        }),
      })
    }
    return entities
  }, [
    t,
    tCommon,
    characterRecords,
    mowRecords,
    npcRecords,
    bossPayload,
    campaignLabel,
    campaignRecords,
    lreRecords,
    itemRecords,
    upgradeRecords,
    withMyItems,
    withInventory,
  ])
}
