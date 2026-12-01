import { useMemo } from "react"
import { useIsAuthenticated } from "@azure/msal-react"

import { useTeams } from "@/entities/team"
import type { Team } from "@/entities/team"

/**
 * The player's teams for Collection's Teams filter: `loading` while they are read, `unavailable`
 * signed out or when they could not be read (the filter is then neither offered nor applied, but
 * `?team=` is kept: sign-in can still be starting up on a reload), else `ready`.
 */
export type CollectionTeamsState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; teams: readonly Team[] }

export const NO_TEAMS: CollectionTeamsState = { status: "unavailable" }

export interface CollectionTeams {
  state: CollectionTeamsState
  /** The teams the filter offers: none until they are read. */
  offered: readonly Team[]
  /** Their ids, which `?team=` is checked against; `undefined` until they are read, and while a
   *  cached list is being refetched (a team made elsewhere since would otherwise be dropped). */
  ids: readonly string[] | undefined
}

/** The signed-in player's teams (My Game › Teams); a guest has none and requests none. */
export function useCollectionTeams(): CollectionTeams {
  const isAuthenticated = useIsAuthenticated()
  const { data, isError, isFetching } = useTeams(isAuthenticated)
  return useMemo<CollectionTeams>(() => {
    const state: CollectionTeamsState = !isAuthenticated
      ? NO_TEAMS
      : data
        ? { status: "ready", teams: data.teams }
        : { status: isError ? "unavailable" : "loading" }
    const offered = state.status === "ready" ? state.teams : []
    return {
      state,
      offered,
      ids:
        state.status === "ready" && !isFetching
          ? offered.map((team) => team.id)
          : undefined,
    }
  }, [isAuthenticated, data, isError, isFetching])
}
