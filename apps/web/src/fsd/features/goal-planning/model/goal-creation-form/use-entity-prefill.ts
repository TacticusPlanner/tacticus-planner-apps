import { useState } from "react"
import type { Progression, Rank, UnitId } from "@workspace/game-domain"
import type { GoalKind } from "@/entities/goal"
import {
  isAtMaxAbility,
  isAtMaxProgression,
  isAtMaxRank,
} from "../shared/goal-validation"

type FieldsWithPrefill<TArgs extends unknown[]> = {
  /** Fills the fields for a newly picked unit. */
  prefillFrom: (...args: TArgs) => void
  /** Moves the start to a newer synced level of the same unit, keeping the target the user picked. */
  followSynced: (...args: TArgs) => void
}

/**
 * Applies the synced rank/progression/ability prefill once per entity selection. A later sync that
 * changes the unit's levels only moves the read-only starts (`followSynced`), so it can't clobber
 * edits the user has since made to the target fields. That includes the first record of a unit
 * picked without one (locked, or still loading): the user may already have filled its targets.
 * Delegates the actual field-level update to each sub-hook's own `prefillFrom`, so this hook only
 * coordinates *when*, not *how*.
 *
 * Returns `resetPrefillGuard`, which the parent calls whenever it resets the target fields (an
 * explicit entity change, a launch prefill, a form reset). It bumps a request counter, so the
 * prefill runs again even when the unit and
 * its synced data are unchanged: re-picking the already-selected unit, or reopening the sheet for
 * it, resets the fields to their defaults (Stone I, no progression, ability 0) and must refill
 * them from the synced unit.
 */
export function useEntityPrefill({
  entityId,
  maxAbilityLevel,
  playerEntity,
  rank,
  rankFields,
  upgradeFields,
  ascensionFields,
  abilityFields,
  setEnabledTypes,
}: {
  entityId: UnitId | undefined
  /** The unit's highest plannable ability level (`maxAbilityLevelFor` its type). */
  maxAbilityLevel: number
  playerEntity:
    | { progressionIndex: Progression; abilities?: { level: number }[] }
    | undefined
  rank: Rank | undefined
  rankFields: FieldsWithPrefill<[Rank | undefined]>
  upgradeFields: FieldsWithPrefill<[Rank | undefined]>
  ascensionFields: FieldsWithPrefill<[Progression]>
  abilityFields: FieldsWithPrefill<[number, number]>
  setEnabledTypes: (
    updater: (current: ReadonlySet<GoalKind>) => ReadonlySet<GoalKind>
  ) => void
}) {
  const activeLevel = playerEntity?.abilities?.[0]?.level ?? 1
  const passiveLevel = playerEntity?.abilities?.[1]?.level ?? 1
  const syncedLevels = playerEntity
    ? [rank, playerEntity.progressionIndex, activeLevel, passiveLevel].join("|")
    : ""

  // Which unit (and which reset request) the target fields were last filled for, and from what.
  const [prefilledFor, setPrefilledFor] = useState<{
    entityId: UnitId
    request: number
    syncedLevels: string
  } | null>(null)
  const [prefillRequest, setPrefillRequest] = useState(0)

  // Applied while rendering (React's "adjust state when a prop changes" pattern), not in an effect:
  // every setter is this form's own state, so the fields never paint unfilled for a synced unit.
  const newSelection =
    prefilledFor?.entityId !== entityId ||
    prefilledFor?.request !== prefillRequest
  if (entityId && !playerEntity && newSelection) {
    setPrefilledFor({ entityId, request: prefillRequest, syncedLevels })
  }
  if (
    entityId &&
    playerEntity &&
    (newSelection || prefilledFor.syncedLevels !== syncedLevels)
  ) {
    setPrefilledFor({ entityId, request: prefillRequest, syncedLevels })

    // A MoW has no `rank` (plan §16 phase 6): `rank` is `undefined` there, and these no-op.
    const apply = newSelection ? "prefillFrom" : "followSynced"
    rankFields[apply](rank)
    upgradeFields[apply](rank)
    ascensionFields[apply](playerEntity.progressionIndex)
    abilityFields[apply](activeLevel, passiveLevel)

    // A toggle the user enabled (or a remembered goal type carried over from the previous creation)
    // before this synced data loaded may turn out to be unavailable once it arrives — an owned unit
    // cannot be unlocked, and maxed-out targets have nowhere to go. Strip it rather than leave a
    // checked-but-disabled toggle sitting in the form.
    const rankMaxed = isAtMaxRank(rank)
    const abilityMaxed = isAtMaxAbility(
      activeLevel,
      passiveLevel,
      maxAbilityLevel
    )
    const progressionMaxed = isAtMaxProgression(playerEntity.progressionIndex)
    setEnabledTypes((current) => {
      const next = new Set(current)
      // Reaching this point means the unit is owned, so Unlock is never available.
      next.delete("Unlock")
      if (rankMaxed) {
        next.delete("Rank")
        next.delete("Upgrade")
      }
      if (abilityMaxed) next.delete("Ability")
      if (progressionMaxed) next.delete("Ascension")
      return next
    })
  }

  return {
    resetPrefillGuard: () => setPrefillRequest((count) => count + 1),
  }
}
