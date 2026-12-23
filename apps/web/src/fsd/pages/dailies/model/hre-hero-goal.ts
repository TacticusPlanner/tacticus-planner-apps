import { progressionAt, progressionIndex } from "@workspace/game-domain"
import type { Progression, UnitId } from "@workspace/game-domain"

import type { CreateGoalPrefill } from "@/entities/goal"
import { hreStepProgression } from "@/entities/hre-mission"
import type { HrePayoff } from "@/entities/hre-mission"

/** Whether the hero is unlocked, and the tier after theirs (null past the last one). */
type HeroStanding = { unlocked: boolean; next: Progression | null }

/** Where the hero stands once an event ends: as the synced roster has them, or as the payoff leaves
 *  them when no roster is synced (null). */
export function heroStanding(
  heroId: string,
  roster: readonly { unitId: string; progressionIndex: Progression }[] | null,
  payoff: Pick<HrePayoff, "reached" | "next">
): HeroStanding {
  if (roster) {
    const hero = roster.find((unit) => unit.unitId === heroId)
    if (!hero) return { unlocked: false, next: null }
    const next = progressionAt(progressionIndex(hero.progressionIndex) + 1)
    return {
      unlocked: true,
      next: next === hero.progressionIndex ? null : next,
    }
  }
  const next = payoff.next ? hreStepProgression(payoff.next.step.id) : undefined
  return {
    unlocked: payoff.reached !== null,
    next: (next as Progression | undefined) ?? null,
  }
}

/** The goal to offer once an event ends: unlock a locked hero, else ascend them to the next tier. A
 *  hero with no tier left gets no goal type of their own. */
export function heroGoalPrefill(
  heroId: UnitId,
  standing: HeroStanding
): CreateGoalPrefill {
  const entity = { entityType: "Character", entityId: heroId } as const
  if (!standing.unlocked) return { ...entity, goalType: "Unlock" }
  return standing.next
    ? { ...entity, goalType: "Ascension", requiredProgression: standing.next }
    : entity
}
