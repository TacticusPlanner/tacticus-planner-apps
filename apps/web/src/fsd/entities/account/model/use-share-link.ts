import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { deleteShareLink, replaceShareLink } from "../api/share-link.api"
import { shareLinkQueries } from "../api/share-link.queries"
import type { ShareLinkKind } from "./share-link"

/** The caller's link of `kind` (null when none); `enabled` false (a guest) never requests it. */
export function useShareLink(kind: ShareLinkKind, enabled = true) {
  return useQuery({ ...shareLinkQueries.own(kind), enabled })
}

/** Makes a new link of `kind` (the first one, or a replacement) and caches it. */
export function useReplaceShareLink(kind: ShareLinkKind) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => replaceShareLink(kind),
    onSuccess: (link) =>
      queryClient.setQueryData(shareLinkQueries.own(kind).queryKey, link),
  })
}

/** Turns the link of `kind` off and caches that there is none. */
export function useDeleteShareLink(kind: ShareLinkKind) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => deleteShareLink(kind),
    onSuccess: () =>
      queryClient.setQueryData(shareLinkQueries.own(kind).queryKey, null),
  })
}

/** A roster shared by link; anyone can read it. */
export function useSharedRoster(token: string) {
  return useQuery(shareLinkQueries.sharedRoster(token))
}
