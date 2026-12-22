import type { Progression, UnitId } from "@workspace/game-domain"

import type { CreateGoalPrefill } from "@/entities/goal"

/** The goal to offer once an event ends: unlock a hero the event left locked, else ascend them to
 *  the next tier. A hero past the event's last tier gets no goal type of their own. */
export function heroGoalPrefill(
  heroId: UnitId,
  reached: { unlocked: boolean; next: Progression | null }
): CreateGoalPrefill {
  const entity = { entityType: "Character", entityId: heroId } as const
  if (!reached.unlocked) return { ...entity, goalType: "Unlock" }
  return reached.next
    ? { ...entity, goalType: "Ascension", requiredProgression: reached.next }
    : entity
}
