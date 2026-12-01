import { useMemo } from "react"
import { useIsAuthenticated } from "@azure/msal-react"

import { useTeams } from "@/entities/team"
import type { Team } from "@/entities/team"

/**
 * The player's teams for Collection's Teams filter: `loading` while they are read, `error` when
 * they could not be (the filter is then not offered or applied), and `ready` with none for a guest.
 */
export type CollectionTeamsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; teams: readonly Team[] }

export const NO_TEAMS: CollectionTeamsState = { status: "ready", teams: [] }

export interface CollectionTeams {
  state: CollectionTeamsState
  /** The teams the filter offers: none while they load or could not be read. */
  offered: readonly Team[]
  /** Their ids, which `?team=` is checked against; `undefined` until they are known. */
  ids: readonly string[] | undefined
}

/** The signed-in player's teams (My Game › Teams); a guest has none and requests none. */
export function useCollectionTeams(): CollectionTeams {
  const isAuthenticated = useIsAuthenticated()
  const { data, isError } = useTeams(isAuthenticated)
  return useMemo<CollectionTeams>(() => {
    const state: CollectionTeamsState = !isAuthenticated
      ? NO_TEAMS
      : data
        ? { status: "ready", teams: data.teams }
        : { status: isError ? "error" : "loading" }
    const offered = state.status === "ready" ? state.teams : []
    return {
      state,
      offered,
      ids:
        state.status === "ready" ? offered.map((team) => team.id) : undefined,
    }
  }, [isAuthenticated, data, isError])
}
