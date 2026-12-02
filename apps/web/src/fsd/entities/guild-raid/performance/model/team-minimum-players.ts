import { createContext, useContext } from "react"

/** The API's team minimum while the guild's Raid settings are not read: a team three players used. */
export const DEFAULT_TEAM_MINIMUM_PLAYERS = 3

/**
 * How many players must have used a team on an encounter before the API shows it on others' top hits,
 * from the guild's Raid settings; the Guild Raid layout provides it for every "Team hidden" hint below.
 */
export const TeamMinimumPlayersContext = createContext(
  DEFAULT_TEAM_MINIMUM_PLAYERS
)

export const useTeamMinimumPlayers = () => useContext(TeamMinimumPlayersContext)
