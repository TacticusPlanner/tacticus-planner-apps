import { useCallback } from "react"

import type { BulkGoalUnit } from "@/features/goal-planning"
import type { Team, TeamRoster } from "@/entities/team"
import { toById, useCatalogDataset } from "@/shared/local-data"
import { useUnitName } from "@/shared/unit-name"

import { teamGoalUnits } from "./team-goal-units"

/**
 * Maps a team to the units its Create goals dialog lists, from the synced roster. Null without a
 * synced roster: every unit would then read as not owned.
 */
export function useTeamGoalUnits(roster: TeamRoster | null) {
  const unitName = useUnitName()
  const characters = useCatalogDataset("characters", toById)
  const charactersById =
    characters.status === "ready" ? characters.data : undefined

  return useCallback(
    (team: Team): BulkGoalUnit[] | null =>
      roster
        ? teamGoalUnits(team, roster, {
            name: (kind, unitId) =>
              unitName(kind === "character" ? "Character" : "Mow", unitId),
            initialRarity: (unitId) =>
              charactersById?.get(unitId)?.initialRarity,
          })
        : null,
    [roster, unitName, charactersById]
  )
}
