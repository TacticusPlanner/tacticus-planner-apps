import type { ShareLinkKind } from "../model/share-link"

/** The share link query keys. A shared roster is keyed apart, since anyone can read it. */
export const shareLinkKeys = {
  all: () => ["share-links"] as const,
  own: (kind: ShareLinkKind) => [...shareLinkKeys.all(), "own", kind] as const,
  sharedRoster: (token: string) =>
    [...shareLinkKeys.all(), "shared-roster", token] as const,
}
