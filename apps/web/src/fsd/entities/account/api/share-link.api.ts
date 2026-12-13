import { ApiError, apiClient, publicApiClient, unwrap } from "@/shared/api"

import { shareLinkSegment } from "../model/share-link"
import type {
  ShareLink,
  ShareLinkKind,
  SharedRoster,
} from "../model/share-link"

/** The caller's link of `kind`, or null when there is none (the API answers 404). */
export async function getShareLink(
  kind: ShareLinkKind,
  signal?: AbortSignal
): Promise<ShareLink | null> {
  try {
    return await unwrap(
      apiClient().GET("/api/v1/me/share-links/{kind}", {
        params: { path: { kind: shareLinkSegment[kind] } },
        signal,
      })
    )
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

/** Makes a new link of `kind`, replacing the old one, whose token stops working at once. 409
 *  `playerDataNotSynced` for a roster link before the first sync. */
export function replaceShareLink(kind: ShareLinkKind): Promise<ShareLink> {
  return unwrap(
    apiClient().POST("/api/v1/me/share-links/{kind}", {
      params: { path: { kind: shareLinkSegment[kind] } },
    })
  )
}

/** Turns the link of `kind` off; its token stops working at once. */
export async function deleteShareLink(kind: ShareLinkKind): Promise<void> {
  await unwrap(
    apiClient().DELETE("/api/v1/me/share-links/{kind}", {
      params: { path: { kind: shareLinkSegment[kind] } },
    })
  )
}

/** A roster shared by link, read without signing in. 404 for a link that does not work (never made,
 *  replaced or turned off), 429 when this client read too many. */
export function getSharedRoster(
  token: string,
  signal?: AbortSignal
): Promise<SharedRoster> {
  return unwrap(
    publicApiClient().GET("/api/v1/shared/roster/{token}", {
      params: { path: { token } },
      signal,
    })
  )
}
