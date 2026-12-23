import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useIsAuthenticated } from "@azure/msal-react"

import { goalQueries } from "@/entities/goal"
import type { GoalDetail } from "@/entities/goal"

/**
 * The units the player has goals for, for Collection's Has goals filter: `loading` while the goals
 * are read, `unavailable` signed out or when they could not be read (the filter is then neither
 * offered nor applied, but `?goals=` is kept: sign-in can still be starting up on a reload), else
 * `ready`.
 */
export type CollectionGoalsState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; unitIds: ReadonlySet<string> }

export const NO_GOALS: CollectionGoalsState = { status: "unavailable" }
const LOADING: CollectionGoalsState = { status: "loading" }

/** The characters and Machines of War with a goal still being worked on: active or paused. */
export function goalUnitIds(
  goals: readonly Pick<GoalDetail, "entityId" | "status">[]
): ReadonlySet<string> {
  return new Set(
    goals
      .filter((goal) => goal.status === "Active" || goal.status === "Paused")
      .map((goal) => goal.entityId)
  )
}

/** The signed-in player's units with goals; a guest has none and requests none. */
export function useCollectionGoals(): CollectionGoalsState {
  const isAuthenticated = useIsAuthenticated()
  const { data, isError } = useQuery({
    ...goalQueries.list(false),
    enabled: isAuthenticated,
  })
  return useMemo<CollectionGoalsState>(() => {
    if (!isAuthenticated) return NO_GOALS
    if (data) return { status: "ready", unitIds: goalUnitIds(data.goals) }
    return isError ? NO_GOALS : LOADING
  }, [isAuthenticated, data, isError])
}
