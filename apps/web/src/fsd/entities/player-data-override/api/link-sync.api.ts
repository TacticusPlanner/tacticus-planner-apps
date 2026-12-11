import { apiClient, unwrap } from "@/shared/api"
import type { ApiSchemas } from "@/shared/api"

export type LinkSyncRequest = ApiSchemas["LinkSyncRequest"]
export type LinkSyncResponse = ApiSchemas["LinkSyncResponse"]

/** A section of the game file that the last Link sync wrote. */
type LinkSyncSectionState = {
  name: string
  fileWrittenAt: string
  syncedAt: string
}

/** The profile's last Link sync, or null when it never synced. */
export type LinkSyncState = {
  syncedAt: string
  source: string
  sections: LinkSyncSectionState[]
}

const path = "/api/v1/link/sync"

export async function getLinkSyncState(
  signal?: AbortSignal
): Promise<LinkSyncState | null> {
  // 204 (never synced) resolves undefined.
  const response = await unwrap<
    ApiSchemas["LinkSyncStateResponse"] | undefined
  >(apiClient().GET(path, { signal }))
  if (response === undefined) return null
  return {
    syncedAt: response.syncedAt,
    source: response.source,
    sections: response.sections.map((section) => ({
      name: section.name,
      fileWrittenAt: section.fileWrittenAt,
      syncedAt: section.syncedAt,
    })),
  }
}

/** Writes the game file's sections into the overrides; a section that matched the last sync is
 *  left alone by the API. */
export async function postLinkSync(
  body: LinkSyncRequest
): Promise<LinkSyncResponse> {
  return unwrap(apiClient().POST(path, { body }))
}
