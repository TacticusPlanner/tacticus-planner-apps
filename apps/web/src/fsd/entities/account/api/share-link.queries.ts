import { queryOptions } from "@tanstack/react-query"

import { ApiError, isTransientApiError } from "@/shared/api"

import type { ShareLinkKind } from "../model/share-link"
import { getShareLink, getSharedRoster } from "./share-link.api"
import { shareLinkKeys } from "./share-link.keys"

export const shareLinkQueries = {
  all: shareLinkKeys.all,
  own: (kind: ShareLinkKind) =>
    queryOptions({
      queryKey: shareLinkKeys.own(kind),
      queryFn: ({ signal }) => getShareLink(kind, signal),
    }),
  sharedRoster: (token: string) =>
    queryOptions({
      queryKey: shareLinkKeys.sharedRoster(token),
      queryFn: ({ signal }) => getSharedRoster(token, signal),
      // A link that does not work stays that way; only an outage or a 429 is worth retrying, and
      // a 429 waits out its own window (the page offers Retry).
      retry: (failures, error) =>
        failures < 2 &&
        isTransientApiError(error) &&
        (!(error instanceof ApiError) || error.status !== 429),
    }),
}
