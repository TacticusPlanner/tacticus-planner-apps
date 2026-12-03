import type {
  EquipmentStorageModel,
  UpgradeStorageModel,
} from "@workspace/game-catalog"
import { Alliance } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"
import type { PlayerDataChunkDto } from "@workspace/player-data"

import { byName } from "./export-names"
import type { ExportNames } from "./export-names"

export type ExportUpgrade = {
  upgradeId: string
  name: string
  rarity: Rarity | null
  amount: number
}

export type ExportEquipment = {
  equipmentId: string
  name: string
  /** The equipment's slot type, e.g. "I_Crit". */
  slot: string | null
  rarity: Rarity | null
  level: number
  amount: number
}

export const exportResourceKinds = [
  "xpBook",
  "orb",
  "abilityBadge",
  "forgeBadge",
  "mowComponent",
  "requisitionOrder",
  "blessedRequisitionOrder",
  "resetStone",
] as const

export type ExportResourceKind = (typeof exportResourceKinds)[number]

/** One countable resource; `id` names an XP book, `alliance`/`rarity` split orbs and badges. */
export type ExportResource = {
  resource: ExportResourceKind
  id: string | null
  alliance: Alliance | null
  rarity: Rarity | null
  amount: number
}

export type ExportInventory = {
  upgrades: ExportUpgrade[]
  equipment: ExportEquipment[]
  resources: ExportResource[]
}

export type InventoryInputs = {
  upgrades: PlayerDataChunkDto<"inventory-upgrades"> | null
  items: PlayerDataChunkDto<"inventory-items"> | null
  inventory: PlayerDataChunkDto<"inventory"> | null
  catalogUpgrades: ReadonlyMap<string, UpgradeStorageModel>
  catalogEquipment: ReadonlyMap<string, EquipmentStorageModel>
}

type RarityAmount = { rarity: Rarity; amount: number }

const alliances = [
  ["imperial", Alliance.Imperial],
  ["xenos", Alliance.Xenos],
  ["chaos", Alliance.Chaos],
] as const

function byAllianceAndRarity(
  resource: ExportResourceKind,
  perAlliance: Record<(typeof alliances)[number][0], readonly RarityAmount[]>
): ExportResource[] {
  return alliances.flatMap(([key, alliance]) =>
    perAlliance[key].map(({ rarity, amount }) => ({
      resource,
      id: null,
      alliance,
      rarity,
      amount,
    }))
  )
}

function resourcesOf(
  inventory: PlayerDataChunkDto<"inventory">
): ExportResource[] {
  const single = (
    resource: ExportResourceKind,
    amount: number
  ): ExportResource => ({
    resource,
    id: null,
    alliance: null,
    rarity: null,
    amount,
  })
  return [
    ...inventory.xpBooks.map(({ xpBookId, amount }): ExportResource => ({
      resource: "xpBook",
      id: xpBookId,
      alliance: null,
      rarity: null,
      amount,
    })),
    ...byAllianceAndRarity("orb", inventory.orbs),
    ...byAllianceAndRarity("abilityBadge", inventory.abilityBadges),
    ...inventory.forgeBadges.map(({ rarity, amount }): ExportResource => ({
      resource: "forgeBadge",
      id: null,
      alliance: null,
      rarity,
      amount,
    })),
    ...alliances.map(([key, alliance]): ExportResource => ({
      resource: "mowComponent",
      id: null,
      alliance,
      rarity: null,
      amount: inventory.components[key].amount,
    })),
    single("requisitionOrder", inventory.requisitionOrdersRegular),
    single("blessedRequisitionOrder", inventory.requisitionOrdersBlessed),
    single("resetStone", inventory.resetStones),
  ].filter((resource) => resource.amount > 0)
}

const equipmentByName = byName<ExportEquipment>(
  (entry) => entry.name,
  (entry) => entry.equipmentId
)

/** The Inventory section: upgrade materials, equipment and resources, leaving out zero amounts. */
export function buildInventory(
  inputs: InventoryInputs,
  names: ExportNames
): ExportInventory {
  const upgrades = (inputs.upgrades ?? [])
    .filter((entry) => entry.amount > 0)
    .map((entry): ExportUpgrade => ({
      upgradeId: entry.upgradeId,
      name: names.upgrade(entry.upgradeId),
      rarity: inputs.catalogUpgrades.get(entry.upgradeId)?.rarity ?? null,
      amount: entry.amount,
    }))
    .toSorted(
      byName(
        (entry) => entry.name,
        (entry) => entry.upgradeId
      )
    )

  const equipment = (inputs.items ?? [])
    .filter((entry) => entry.amount > 0)
    .map((entry): ExportEquipment => {
      const catalog = inputs.catalogEquipment.get(entry.itemId)
      return {
        equipmentId: entry.itemId,
        name: names.equipment(entry.itemId),
        slot: catalog?.type ?? null,
        rarity: catalog?.rarity ?? null,
        level: entry.level,
        amount: entry.amount,
      }
    })
    .toSorted((a, b) => {
      const byItem = equipmentByName(a, b)
      return byItem === 0 ? a.level - b.level : byItem
    })

  return {
    upgrades,
    equipment,
    resources: inputs.inventory ? resourcesOf(inputs.inventory) : [],
  }
}
