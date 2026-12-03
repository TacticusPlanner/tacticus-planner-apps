import type {
  EquipmentStorageModel,
  UpgradeStorageModel,
} from "@workspace/game-catalog"
import type { PlayerDataChunkDto } from "@workspace/player-data"
import { describe, expect, it } from "vitest"

import { idNames } from "./export-names"
import { buildInventory } from "./inventory.records"
import type { InventoryInputs } from "./inventory.records"

const none = [] as const

const inventory = {
  xpBooks: [
    { xpBookId: "bookRare", amount: 4 },
    { xpBookId: "bookEpic", amount: 0 },
  ],
  orbs: {
    imperial: [{ rarity: "Legendary", amount: 12 }],
    xenos: none,
    chaos: [{ rarity: "Epic", amount: 0 }],
  },
  abilityBadges: {
    imperial: none,
    xenos: [{ rarity: "Mythic", amount: 2 }],
    chaos: none,
  },
  forgeBadges: [{ rarity: "Rare", amount: 9 }],
  components: {
    imperial: { amount: 3 },
    xenos: { amount: 0 },
    chaos: { amount: 1 },
  },
  requisitionOrdersRegular: 5,
  requisitionOrdersBlessed: 0,
  resetStones: 2,
} as unknown as PlayerDataChunkDto<"inventory">

function inputs(overrides: Partial<InventoryInputs> = {}): InventoryInputs {
  return {
    upgrades: [
      { upgradeId: "upgB", amount: 3 },
      { upgradeId: "upgA", amount: 1 },
      { upgradeId: "upgZero", amount: 0 },
    ] as unknown as PlayerDataChunkDto<"inventory-upgrades">,
    items: [
      { itemId: "I_Crit_L001", level: 3, amount: 1 },
      { itemId: "I_Crit_L001", level: 1, amount: 2 },
      { itemId: "I_Def_E001", level: 1, amount: 0 },
    ] as unknown as PlayerDataChunkDto<"inventory-items">,
    inventory,
    catalogUpgrades: new Map([
      ["upgA", { rarity: "Rare" }],
    ]) as unknown as ReadonlyMap<string, UpgradeStorageModel>,
    catalogEquipment: new Map([
      ["I_Crit_L001", { type: "I_Crit", rarity: "Legendary" }],
    ]) as unknown as ReadonlyMap<string, EquipmentStorageModel>,
    ...overrides,
  }
}

describe("buildInventory", () => {
  it("lists upgrades by name with catalog rarity, leaving out zero amounts", () => {
    expect(buildInventory(inputs(), idNames).upgrades).toEqual([
      { upgradeId: "upgA", name: "upgA", rarity: "Rare", amount: 1 },
      { upgradeId: "upgB", name: "upgB", rarity: null, amount: 3 },
    ])
  })

  it("lists equipment by name then level, with slot and rarity", () => {
    expect(buildInventory(inputs(), idNames).equipment).toEqual([
      {
        equipmentId: "I_Crit_L001",
        name: "I_Crit_L001",
        slot: "I_Crit",
        rarity: "Legendary",
        level: 1,
        amount: 2,
      },
      {
        equipmentId: "I_Crit_L001",
        name: "I_Crit_L001",
        slot: "I_Crit",
        rarity: "Legendary",
        level: 3,
        amount: 1,
      },
    ])
  })

  it("splits resources by kind, alliance and rarity, leaving out zero amounts", () => {
    expect(buildInventory(inputs(), idNames).resources).toEqual([
      {
        resource: "xpBook",
        id: "bookRare",
        alliance: null,
        rarity: null,
        amount: 4,
      },
      {
        resource: "orb",
        id: null,
        alliance: "Imperial",
        rarity: "Legendary",
        amount: 12,
      },
      {
        resource: "abilityBadge",
        id: null,
        alliance: "Xenos",
        rarity: "Mythic",
        amount: 2,
      },
      {
        resource: "forgeBadge",
        id: null,
        alliance: null,
        rarity: "Rare",
        amount: 9,
      },
      {
        resource: "mowComponent",
        id: null,
        alliance: "Imperial",
        rarity: null,
        amount: 3,
      },
      {
        resource: "mowComponent",
        id: null,
        alliance: "Chaos",
        rarity: null,
        amount: 1,
      },
      {
        resource: "requisitionOrder",
        id: null,
        alliance: null,
        rarity: null,
        amount: 5,
      },
      {
        resource: "resetStone",
        id: null,
        alliance: null,
        rarity: null,
        amount: 2,
      },
    ])
  })

  it("is empty without inventory chunks", () => {
    expect(
      buildInventory(
        inputs({ upgrades: null, items: null, inventory: null }),
        idNames
      )
    ).toEqual({ upgrades: [], equipment: [], resources: [] })
  })
})
