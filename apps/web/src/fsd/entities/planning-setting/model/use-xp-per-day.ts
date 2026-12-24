import { useMemo } from "react"

import { combineReadStates } from "@/shared/lib"
import type { ReadState } from "@/shared/lib"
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

export type XpCalculator = {
  xpByBook: XpByBook
  /** The roster's blue-star characters with free weekly shards; null until a roster has synced. */
  blueStarCharacterIds: readonly string[] | null
  weekly: (answers: XpIncomeCalculator) => Record<XpSource, number>
}

/** What turns calculator answers into XP: the books' XP and the roster's blue-star characters. */
export function useXpCalculator(): ReadState<XpCalculator> {
  const rulesRead = useCatalogDataset("progression-rules", toXpByBook)
  const rosterRead = usePlayerChunk("characters", toBlueStarIds)
  return useMemo(() => {
    const read = combineReadStates(rulesRead, rosterRead)
    if (read.status !== "ready") return read
    const [xpByBook, blueStarCharacterIds] = read.data
    // The rules arrive with the first catalog sync.
    if (!xpByBook) return { status: "loading", retry: read.retry }
    return {
      status: "ready",
      retry: read.retry,
      data: {
        xpByBook,
        blueStarCharacterIds,
        weekly: (answers) =>
          weeklyXpBySource(answers, blueStarCharacterIds ?? [], xpByBook),
      },
    }
  }, [rulesRead, rosterRead])
}

const toBlueStarIds = (
  characters: Parameters<typeof blueStarShardCharacters>[0] | null
) => characters && blueStarShardCharacters(characters)

const positive = (xp: number) => (xp > 0 ? xp : null)

/** The XP a day the account's plans count on: the typed amount, or what the calculator's answers add
 *  up to; `null` when the player set none or counts none. Only the calculator needs a read, so only
 *  then can it be loading or failed. */
export function useXpPerDay(): ReadState<number | null> {
  const { settings } = usePlanningSettings()
  const calculator = useXpCalculator()
  const { retry } = calculator
  const income = xpIncomeOf(settings)
  if (income.xpPerDay !== null || !income.calculator)
    return { status: "ready", data: positive(income.xpPerDay ?? 0), retry }
  if (calculator.status !== "ready") return { status: calculator.status, retry }
  const xpPerDay = xpPerDayFrom(calculator.data.weekly(income.calculator))
  return { status: "ready", data: positive(xpPerDay), retry }
}
