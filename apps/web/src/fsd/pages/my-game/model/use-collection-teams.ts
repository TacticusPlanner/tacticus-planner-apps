import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"

import { teamQueries } from "@/entities/team"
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
  /** Their ids, which `?team=` is checked against; `undefined` until a list read from the server
   *  on this visit arrives. A cached list is offered meanwhile, but checking a link against it
   *  could drop a team made on another device since. */
  ids: readonly string[] | undefined
}

/**
 * The signed-in player's teams (My Game › Teams); a guest has none and requests none. The list is
 * always read again on opening the page, however fresh the cached one, so `ids` reflect the server.
 */
export function useCollectionTeams(): CollectionTeams {
  const isAuthenticated = useIsAuthenticated()
  const { data, isError, isFetching, isFetchedAfterMount } = useQuery({
    ...teamQueries.list(),
    enabled: isAuthenticated,
    refetchOnMount: "always",
  })
  const current = isFetchedAfterMount && !isFetching && !isError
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
        state.status === "ready" && current
          ? offered.map((team) => team.id)
          : undefined,
    }
  }, [isAuthenticated, data, isError, current])
}
