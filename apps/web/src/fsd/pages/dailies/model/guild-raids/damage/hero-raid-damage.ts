import { expectedAttackDamage } from "@workspace/game-domain"
import type {
  ArmourMargin,
  AttackDamage,
  DefenceProfile,
  Progression,
  Rank,
} from "@workspace/game-domain"

import { slotIndexOf } from "@/shared/equipment"
import { characterCombatStatsAt } from "@/shared/unit-power"
import type {
  CharacterPowerValues,
  UnitPowerContext,
} from "@/shared/unit-power"

/** A synced character, as the estimate reads it. */
export type DamageRosterCharacter = {
  unitId: string
  rank: Rank
  progressionIndex: Progression
  appliedUpgradeSlots: readonly number[]
  abilities: readonly { level: number }[]
  equippedItems: readonly {
    slotId: string
    equipmentId: string
    level: number
  }[]
}

/** The catalog character fields the estimate reads: its weapons and item slots. */
type DamageCharacter = {
  meleeDamage: string
  meleeHits: number
  rangedDamage: string | null
  rangedHits: number | null
  equipmentSlots: readonly string[]
  eligibleEquipment: readonly { equipmentIds: readonly string[] }[]
}

/** The catalog item fields the swap advice reads. */
type DamageItem = {
  id: string
  rarity: string
  type: string
  isRelic: boolean
  levels: readonly { stats: Readonly<Record<string, number>> }[]
}

type DamageType = { piercingRatio: number; traits: readonly string[] }

export type RaidDamageCatalog = {
  power: UnitPowerContext
  characters: ReadonlyMap<string, DamageCharacter>
  items: ReadonlyMap<string, DamageItem>
  damageTypes: ReadonlyMap<string, DamageType>
}

type HeroAttack = {
  kind: "melee" | "ranged"
  damageType: string
  hits: number
}

/** Another crit item of the same rarity that hits this target harder than the one worn. */
type CritItemSwap = {
  fromItemId: string
  toItemId: string
  /** The level compared at: the worn item's, capped at the other item's top level. */
  level: number
  /** Extra expected damage per attack, as a fraction (0.12 = +12%). */
  gain: number
}

export type HeroRaidDamage = {
  characterId: string
  progression: Progression
  /** The weapon that deals the most to this target. */
  attack: HeroAttack
  /** Expected damage of one normal attack, crits and the target's blocks included. */
  expected: number
  /** Share of the attack's damage the target's blocks take away (0–1). */
  blockLoss: number
  armour: ArmourMargin
  swap?: CritItemSwap
}

/** A crit swap is shown from this gain up; below it the choice is noise next to a level step. */
export const CRIT_SWAP_MIN_GAIN = 0.05

const CRIT_SLOT = "I_Crit"

type Loadout = readonly { equipmentId: string; level: number }[]

function valuesFor(
  record: DamageRosterCharacter,
  items: Loadout
): CharacterPowerValues {
  return {
    rank: record.rank,
    progression: record.progressionIndex,
    appliedUpgradeSlots: record.appliedUpgradeSlots,
    activeAbilityLevel: record.abilities[0]?.level ?? 1,
    passiveAbilityLevel: record.abilities[1]?.level ?? 1,
    items,
  }
}

function weaponsOf(character: DamageCharacter): HeroAttack[] {
  const weapons: HeroAttack[] = []
  if (character.meleeDamage && character.meleeHits > 0) {
    weapons.push({
      kind: "melee",
      damageType: character.meleeDamage,
      hits: character.meleeHits,
    })
  }
  if (character.rangedDamage && (character.rangedHits ?? 0) > 0) {
    weapons.push({
      kind: "ranged",
      damageType: character.rangedDamage,
      hits: character.rangedHits ?? 0,
    })
  }
  return weapons
}

/** One synced hero with its catalog record, worn items and weapons. */
type HeroInput = {
  record: DamageRosterCharacter
  character: DamageCharacter
  items: Loadout
  weapons: readonly HeroAttack[]
}

/** The weapon that deals the most to `target` wearing `hero.items`; null when unavailable. */
function bestAttack(
  hero: HeroInput,
  catalog: RaidDamageCatalog,
  target: DefenceProfile
): { attack: HeroAttack; damage: AttackDamage } | null {
  const stats = characterCombatStatsAt(
    hero.record.unitId,
    valuesFor(hero.record, hero.items),
    catalog.power
  )
  if (!stats) return null
  let best: { attack: HeroAttack; damage: AttackDamage } | null = null
  for (const weapon of hero.weapons) {
    const damageType = catalog.damageTypes.get(weapon.damageType)
    if (!damageType) continue
    const damage = expectedAttackDamage(
      {
        damage: stats.damage,
        critChance: stats.critChance,
        critDamage: stats.critDamage,
        hits: weapon.hits,
        pierceRatio: damageType.piercingRatio / 100,
        blockable: !damageType.traits.includes("NoBlocking"),
      },
      target
    )
    if (!best || damage.expected > best.damage.expected) {
      best = { attack: weapon, damage }
    }
  }
  return best
}

const critChanceAt = (item: DamageItem, level: number) =>
  item.levels[level - 1]?.stats.critChance

/**
 * The other crit items a worn crit item could be swapped for, at the worn level (capped at the
 * other item's top level): same rarity, not a relic, a different chance tier. Items in a crit slot
 * trade chance for damage at one fixed product, so a different tier is the only real alternative.
 */
function critAlternatives(
  worn: DamageRosterCharacter["equippedItems"][number],
  character: DamageCharacter,
  catalog: RaidDamageCatalog
): { id: string; level: number }[] {
  const slotIndex = slotIndexOf(worn.slotId)
  if (slotIndex === undefined) return []
  if (character.equipmentSlots[slotIndex] !== CRIT_SLOT) return []
  const wornItem = catalog.items.get(worn.equipmentId)
  if (!wornItem || wornItem.isRelic) return []
  const wornChance = critChanceAt(wornItem, worn.level)
  const ids = character.eligibleEquipment[slotIndex]?.equipmentIds ?? []
  return ids.flatMap((id) => {
    const other = catalog.items.get(id)
    if (
      !other ||
      other.isRelic ||
      other.type !== CRIT_SLOT ||
      other.rarity !== wornItem.rarity
    ) {
      return []
    }
    const level = Math.min(worn.level, other.levels.length)
    return level >= 1 && critChanceAt(other, level) !== wornChance
      ? [{ id, level }]
      : []
  })
}

/** The best crit item swap for this target, when it adds at least `CRIT_SWAP_MIN_GAIN`. */
function critSwap(
  hero: HeroInput,
  catalog: RaidDamageCatalog,
  target: DefenceProfile,
  current: number
): CritItemSwap | undefined {
  if (current <= 0) return undefined
  let best: CritItemSwap | undefined
  for (const [position, worn] of hero.record.equippedItems.entries()) {
    for (const { id, level } of critAlternatives(
      worn,
      hero.character,
      catalog
    )) {
      const swapped = hero.items.map((item, index) =>
        index === position ? { equipmentId: id, level } : item
      )
      const result = bestAttack({ ...hero, items: swapped }, catalog, target)
      const gain = result ? result.damage.expected / current - 1 : 0
      if (gain >= CRIT_SWAP_MIN_GAIN && (!best || gain > best.gain)) {
        best = { fromItemId: worn.equipmentId, toItemId: id, level, gain }
      }
    }
  }
  return best
}

/**
 * Each synced hero's expected damage per normal attack against `target` with the items it wears,
 * most damage first: its best weapon, how much the target's blocks take, where its hits sit against
 * the armour breakpoint, and a crit item that would hit this target noticeably harder. Abilities and
 * buffs are not counted. A hero the catalog or the power data doesn't cover is left out.
 */
export function estimateRaidDamage(
  roster: readonly DamageRosterCharacter[],
  catalog: RaidDamageCatalog,
  target: DefenceProfile
): HeroRaidDamage[] {
  const rows: HeroRaidDamage[] = []
  for (const record of roster) {
    const character = catalog.characters.get(record.unitId)
    if (!character) continue
    const hero: HeroInput = {
      record,
      character,
      items: record.equippedItems.map(({ equipmentId, level }) => ({
        equipmentId,
        level,
      })),
      weapons: weaponsOf(character),
    }
    const best = bestAttack(hero, catalog, target)
    if (!best) continue
    const { damage } = best
    const swap = critSwap(hero, catalog, target, damage.expected)
    rows.push({
      characterId: record.unitId,
      progression: record.progressionIndex,
      attack: best.attack,
      expected: damage.expected,
      blockLoss:
        damage.withoutBlock > 0
          ? Math.max(0, 1 - damage.expected / damage.withoutBlock)
          : 0,
      armour: damage.armour,
      ...(swap ? { swap } : {}),
    })
  }
  return rows.toSorted((a, b) =>
    a.expected === b.expected
      ? a.characterId.localeCompare(b.characterId)
      : b.expected - a.expected
  )
}
