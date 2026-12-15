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
