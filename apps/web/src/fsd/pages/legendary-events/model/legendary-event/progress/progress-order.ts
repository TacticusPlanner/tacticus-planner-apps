import type { BattleProgressView } from "@/entities/legendary-event"

/** A lane's battles as the progress grid lists them, every lane reading 1 → last (LE audit 3, R6):
 *  the run of fully cleared battles from battle 1 (`leading`, folded behind one "Battles 1–n
 *  cleared" row), then every other battle in battle order, cleared ones tinted in place. */
export function splitLeadingCleared<
  T extends Pick<BattleProgressView, "complete">,
>(battles: readonly T[]): { leading: T[]; rest: T[] } {
  const firstOpen = battles.findIndex((battle) => !battle.complete)
  const count = firstOpen === -1 ? battles.length : firstOpen
  return { leading: battles.slice(0, count), rest: battles.slice(count) }
}
