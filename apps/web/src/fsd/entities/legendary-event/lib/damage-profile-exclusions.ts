import { characterDamageTypes } from "@/shared/lib"

/**
 * Ability damage a unit reduces or reacts to rather than deals, ported from V1's
 * `damage-profile-exclusions.ts`. The catalog lists these in the unit's ability damage, which would
 * otherwise make it satisfy a "deals damage type X" objective it cannot meet in game. V1 knew the
 * direct-damage id as `Direct`; the V2 catalog emits `DirectDamage`, so both are listed.
 */
const DAMAGE_PROFILE_EXCLUSIONS: Readonly<Record<string, readonly string[]>> = {
  votanChampion: ["Psychic", "Direct", "DirectDamage"],
  thousSekhetar: ["Psychic"],
}

/** The damage types a unit deals for "deals damage type X" objectives (Legendary Event, Quest):
 *  `characterDamageTypes` minus the unit's damage-profile exclusions. */
export function unitDealtDamageTypes(
  unit: { id: string } & Parameters<typeof characterDamageTypes>[0]
): string[] {
  const excluded = DAMAGE_PROFILE_EXCLUSIONS[unit.id]
  const types = characterDamageTypes(unit)
  return excluded ? types.filter((type) => !excluded.includes(type)) : types
}

/**
 * The share of a unit's damage that is `damageType`, for damage missions: its damage sources (melee
 * attack, ranged attack, each active and passive ability damage) weigh the same, and a source the
 * unit's damage-profile exclusions name counts as another type. 0 for a unit with no source.
 */
export function unitDamageShare(
  unit: { id: string } & Parameters<typeof characterDamageTypes>[0],
  damageType: string
): number {
  const sources = [
    unit.meleeDamage,
    unit.rangedDamage ?? undefined,
    ...(unit.activeAbilityDamage ?? []),
    ...(unit.passiveAbilityDamage ?? []),
  ].filter((type): type is string => Boolean(type))
  if (sources.length === 0) return 0
  const excluded = DAMAGE_PROFILE_EXCLUSIONS[unit.id] ?? []
  if (excluded.includes(damageType)) return 0
  return sources.filter((type) => type === damageType).length / sources.length
}

/** Where a unit's damage comes from. */
type DamageOrigin = "melee" | "ranged" | "active" | "passive"

/** One source of a unit's damage with the types it deals (and, for attacks, its hits). */
export interface UnitDamageOrigin {
  origin: DamageOrigin
  types: string[]
  hits?: number
}

/**
 * A unit's damage by where it comes from (melee attack, ranged attack, active ability, passive
 * ability), each type once per source; ability damage the unit's damage-profile exclusions name is
 * left out, as for objectives. Sources without damage are left out.
 */
export function unitDamageOrigins(
  unit: { id: string } & Parameters<typeof characterDamageTypes>[0] & {
      meleeHits?: number
      rangedHits?: number | null
    }
): UnitDamageOrigin[] {
  const excluded = DAMAGE_PROFILE_EXCLUSIONS[unit.id] ?? []
  const abilities = (types: readonly string[] | undefined) => [
    ...new Set((types ?? []).filter((type) => !excluded.includes(type))),
  ]
  const origins: UnitDamageOrigin[] = [
    {
      origin: "melee",
      types: unit.meleeDamage ? [unit.meleeDamage] : [],
      ...(unit.meleeHits === undefined ? {} : { hits: unit.meleeHits }),
    },
    {
      origin: "ranged",
      types: unit.rangedDamage ? [unit.rangedDamage] : [],
      ...(unit.rangedHits == null ? {} : { hits: unit.rangedHits }),
    },
    { origin: "active", types: abilities(unit.activeAbilityDamage) },
    { origin: "passive", types: abilities(unit.passiveAbilityDamage) },
  ]
  return origins.filter((entry) => entry.types.length > 0)
}
