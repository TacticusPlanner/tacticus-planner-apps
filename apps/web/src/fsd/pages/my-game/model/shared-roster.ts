import { shareLinkIssues } from "@/entities/account"
import type { SharedRoster } from "@/entities/account"
import { ApiError, apiIssue } from "@/shared/api"

import type { CollectionRosterOverride } from "./use-collection-view"
import type { CollectionQuery } from "./collection-query"

/** Why a shared roster could not be shown. */
export type SharedRosterFailure =
  /** The link was never made, was replaced or was turned off (the API does not say which). */
  | { kind: "notFound" }
  /** This client read too many shared rosters; `retryAfterSeconds` from the 429's Retry-After. */
  | { kind: "rateLimited"; retryAfterSeconds?: number }
  | { kind: "failed" }

export function sharedRosterFailure(error: unknown): SharedRosterFailure {
  if (error instanceof ApiError && error.status === 404) {
    return { kind: "notFound" }
  }
  if (error instanceof ApiError && error.status === 429) {
    return { kind: "rateLimited", retryAfterSeconds: error.retryAfterSeconds }
  }
  return { kind: "failed" }
}

/** A shared roster in the synced roster's shape, for the Collection view: the API serves the same
 *  unit records a personal snapshot does. */
export function asSharedCollectionRoster(
  shared: SharedRoster
): CollectionRosterOverride {
  return {
    characters: shared.roster
      .characters as CollectionRosterOverride["characters"],
    mows: shared.roster.mows as CollectionRosterOverride["mows"],
  }
}

/** The Collection query a shared roster lists with: never a quick filter, since those read the
 *  viewer's own inventory, and no teams or goals, which are the viewer's. */
export function sharedRosterQuery(query: CollectionQuery): CollectionQuery {
  if (
    query.quick === null &&
    query.teams.length === 0 &&
    query.goals === null
  ) {
    return query
  }
  return { ...query, quick: null, teams: [], goals: null }
}

/** Why the Share roster dialog could not make or turn off the link. */
export type ShareLinkFailure = "notSynced" | "failed"

export function shareLinkFailure(error: unknown): ShareLinkFailure {
  return apiIssue(error, shareLinkIssues.notSynced) ? "notSynced" : "failed"
}
