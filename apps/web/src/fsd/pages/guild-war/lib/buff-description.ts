import type { Rarity } from "@workspace/game-domain"

import type { GuildWarSeason } from "./season"

/** A `{[variable]}` slot, with the "%" the game writes after it when there is one. */
const SLOT = /\{\[(\w+)\]\}(%?)/g

/** How a growing value's later levels are worded: its step per level ("(+1 per level)"), or, when
 *  the steps differ, its level 2 value ("(3 at level 2)"). */
export interface BuffLevelWording {
  perLevel: (step: string) => string
  atLevel2: (value: string) => string
}

/** Whether every level adds the same amount, so one step per level holds for all of them. */
function growsEvenly(values: readonly number[]): boolean {
  const steps = values
    .slice(1)
    .map((value, index) => value - (values[index] ?? value))
  return steps.every((step) => step === steps[0])
}

/**
 * A number the game ships for every buff level, as the defenders meet it with one zone giving the
 * buff: its level 1 value ("2"). When the value grows with the level (each further zone giving the
 * buff adds one), its step per level follows when every level adds the same ("2 (+1 per level)"),
 * else its level 2 value ("2 (3 at level 2)"), so the hint never claims a step later levels break.
 * The war's battlefield level does not change it.
 */
function figure(
  values: readonly number[] | undefined,
  unit: string,
  wording: BuffLevelWording
): string | undefined {
  const [first, second] = values ?? []
  if (first === undefined || !values) return undefined
  const value = `${first}${unit}`
  if (second === undefined || values.every((entry) => entry === first)) {
    return value
  }
  if (!growsEvenly(values)) {
    return `${value} ${wording.atLevel2(`${second}${unit}`)}`
  }
  const step = second - first
  return `${value} ${wording.perLevel(`${step > 0 ? "+" : ""}${step}${unit}`)}`
}

/** A number at one buff level (how many zones give the buff): exactly the game's value there, its
 *  last when the game ships fewer levels. */
function figureAt(
  values: readonly number[] | undefined,
  unit: string,
  level: number
): string | undefined {
  const value = values?.[Math.min(level, values.length) - 1]
  return value === undefined ? undefined : `${value}${unit}`
}

/**
 * A buff's description with its `{[variable]}` slots filled from the season's buff abilities: the
 * ability for the defenders' rarity when the game keys them by rarity, else its only one. Each slot
 * shows its level 1 value and, when it grows, how later levels differ (`wording`); with a `level`
 * (how many zones gave it), exactly its value at that level. A slot the season gives no value for
 * reads "?". Undefined without a description.
 */
export function fillBuffDescription(
  template: string | undefined,
  season: GuildWarSeason | undefined,
  buffId: string,
  rarity: Rarity | undefined,
  wording: BuffLevelWording,
  level?: number
): string | undefined {
  if (!template) return undefined
  const abilities =
    season?.buffs.find((buff) => buff.id === buffId)?.abilities ?? []
  const ability =
    abilities.find((entry) => entry.rarity === rarity) ??
    abilities.find((entry) => entry.rarity === null) ??
    abilities[0]
  return template.replaceAll(
    SLOT,
    (_, name: string, unit: string) =>
      (level === undefined
        ? figure(ability?.variables[name], unit, wording)
        : figureAt(ability?.variables[name], unit, level)) ?? `?${unit}`
  )
}
