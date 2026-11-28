import type { Rarity } from "@workspace/game-domain"

import type { GuildWarSeason } from "./season"

/** A `{[variable]}` slot, with the "%" the game writes after it when there is one. */
const SLOT = /\{\[(\w+)\]\}(%?)/g

/**
 * A number the game ships for every buff level, as the defenders meet it with one zone giving the
 * buff: its level 1 value ("2"). When the value grows with the level (each further zone giving the
 * buff adds one), the step to level 2 follows, worded by `perLevel` ("2 (+1 per level)"). The war's
 * battlefield level does not change it.
 */
function figure(
  values: readonly number[] | undefined,
  unit: string,
  perLevel: (step: string) => string
): string | undefined {
  const [first, second] = values ?? []
  if (first === undefined) return undefined
  const value = `${first}${unit}`
  if (second === undefined || second === first) return value
  const step = second - first
  return `${value} ${perLevel(`${step > 0 ? "+" : ""}${step}${unit}`)}`
}

/**
 * A buff's description with its `{[variable]}` slots filled from the season's buff abilities: the
 * ability for the defenders' rarity when the game keys them by rarity, else its only one. Each slot
 * shows its level 1 value and, when it grows, its step per level (`perLevel` words it). A slot the
 * season gives no value for reads "?". Undefined without a description.
 */
export function fillBuffDescription(
  template: string | undefined,
  season: GuildWarSeason | undefined,
  buffId: string,
  rarity: Rarity | undefined,
  perLevel: (step: string) => string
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
      figure(ability?.variables[name], unit, perLevel) ?? `?${unit}`
  )
}
