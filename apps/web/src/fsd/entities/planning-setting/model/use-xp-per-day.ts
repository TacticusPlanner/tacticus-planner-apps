import { useMemo } from "react"

import { readyData } from "@/shared/lib"
import { useCatalogDataset, usePlayerChunk } from "@/shared/local-data"

import { usePlanningSettings } from "./use-planning-settings"
import { xpIncomeOf } from "./types"
import {
  blueStarShardCharacters,
  toXpByBook,
  weeklyXpBySource,
  xpPerDayFrom,
} from "./xp-income"
import type { XpByBook, XpIncomeCalculator, XpSource } from "./xp-income"

/** What turns calculator answers into XP: the books' XP and the roster's blue-star characters.
 *  `undefined` until both are read. */
export function useXpCalculator():
  | {
      xpByBook: XpByBook
      blueStarCharacterIds: readonly string[]
      weekly: (answers: XpIncomeCalculator) => Record<XpSource, number>
    }
  | undefined {
  const xpByBook = readyData(useCatalogDataset("progression-rules", toXpByBook))
  const blueStarCharacterIds = readyData(
    usePlayerChunk("characters", toBlueStarIds)
  )
  return useMemo(
    () =>
      xpByBook && blueStarCharacterIds
        ? {
            xpByBook,
            blueStarCharacterIds,
            weekly: (answers) =>
              weeklyXpBySource(answers, blueStarCharacterIds, xpByBook),
          }
        : undefined,
    [xpByBook, blueStarCharacterIds]
  )
}

const toBlueStarIds = (
  characters: Parameters<typeof blueStarShardCharacters>[0] | null
) => blueStarShardCharacters(characters ?? [])

const positive = (xp: number) => (xp > 0 ? xp : null)

/** The XP a day the account's plans count on: the typed amount, or what the calculator's answers add
 *  up to. `null` when the player set none, counts none, or the calculator's data is not read yet. */
export function useXpPerDay(): number | null {
  const { settings } = usePlanningSettings()
  const calculator = useXpCalculator()
  const income = xpIncomeOf(settings)
  if (income.xpPerDay !== null) return positive(income.xpPerDay)
  if (!income.calculator || !calculator) return null
  return positive(xpPerDayFrom(calculator.weekly(income.calculator)))
}
