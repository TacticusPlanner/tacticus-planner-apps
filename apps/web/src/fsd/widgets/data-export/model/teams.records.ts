import type { Team, TeamMode } from "@/entities/team"

import type { ExportNames } from "./export-names"

type NamedUnit = { unitId: string; name: string }

export type ExportTeam = {
  teamId: string
  name: string
  /** 1-based place in the player's saved order. */
  position: number
  modes: TeamMode[]
  characters: NamedUnit[]
  /** Index in `characters` where the flex (optional) slots start, or null. */
  flexStartIndex: number | null
  mows: NamedUnit[]
  mowFlexStartIndex: number | null
  incursionMows: NamedUnit[]
  campaignGroupId: string | null
  rarityCap: Team["rarityCap"]
  survivalEventKey: string | null
  notes: string | null
}

/** The Teams section, in the player's saved order. */
export function buildTeams(
  teams: readonly Team[],
  names: ExportNames
): ExportTeam[] {
  const named =
    (kind: "character" | "mow") =>
    (unitId: string): NamedUnit => ({ unitId, name: names.unit(kind, unitId) })
  return teams
    .toSorted((a, b) => a.position - b.position)
    .map((team, index) => ({
      teamId: team.id,
      name: team.name,
      position: index + 1,
      modes: [...team.modes],
      characters: team.characterIds.map(named("character")),
      flexStartIndex: team.flexStartIndex,
      mows: team.mowIds.map(named("mow")),
      mowFlexStartIndex: team.mowFlexStartIndex,
      incursionMows: team.incursionMowIds.map(named("mow")),
      campaignGroupId: team.campaignGroupId,
      rarityCap: team.rarityCap,
      survivalEventKey: team.survivalEventKey,
      notes: team.notes,
    }))
}
