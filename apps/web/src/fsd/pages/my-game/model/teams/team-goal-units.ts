import { startingProgression, unitIdSchema } from "@workspace/game-domain"
import type { Rarity } from "@workspace/game-domain"

import { bulkUnitKey } from "@/features/goal-planning"
import type { BulkGoalUnit } from "@/features/goal-planning"
import type { Team, TeamRoster } from "@/entities/team"

type TeamGoalLookups = {
  /** A unit's display name. */
  name: (kind: BulkGoalUnit["kind"], unitId: string) => string
  /** A character's starting rarity from the catalog; Machines of War have none. */
  initialRarity: (unitId: string) => Rarity | undefined
}

/** Whether the team has any unit to plan goals for. */
export const teamHasGoalUnits = (team: Pick<Team, "characterIds" | "mowIds">) =>
  team.characterIds.length > 0 || team.mowIds.length > 0

/**
 * A team's units as the bulk goal dialog plans them: its characters (core then flex) and then its
 * Machines of War, each with its synced values or, when not owned, where it would start. A team's
 * Incursion MoWs are the Incursions it is for, not members, so they are left out.
 */
export function teamGoalUnits(
  team: Pick<Team, "characterIds" | "mowIds">,
  roster: TeamRoster,
  lookups: TeamGoalLookups
): BulkGoalUnit[] {
  const units = new Map<string, BulkGoalUnit>()
  const add = (kind: BulkGoalUnit["kind"], id: string) => {
    const unitId = unitIdSchema.parse(id)
    const key = bulkUnitKey({ kind, unitId })
    if (units.has(key)) return
    const base = { kind, unitId, name: lookups.name(kind, id) }
    const owned = (kind === "character" ? roster.characters : roster.mows).get(
      id
    )
    units.set(
      key,
      owned
        ? {
            ...base,
            owned: true,
            progression: owned.progression,
            rank: kind === "character" ? owned.rank : undefined,
            abilityLevels: owned.abilityLevels,
          }
        : {
            ...base,
            owned: false,
            // A Machine of War's catalog has no initial rarity; it starts at Common.
            startProgression: startingProgression(
              (kind === "character" ? lookups.initialRarity(id) : undefined) ??
                "Common"
            ),
          }
    )
  }
  for (const id of team.characterIds) add("character", id)
  for (const id of team.mowIds) add("mow", id)
  return [...units.values()]
}
