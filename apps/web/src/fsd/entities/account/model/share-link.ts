import type { ApiSchemas as S } from "@/shared/api"

/** What a share link shows (`ShareLinkKind`); the roster is the only kind so far. */
export type ShareLinkKind = S["ShareLinkKind"]

/** The caller's share link of one kind (`GET me/share-links/{kind}`). */
export type ShareLink = S["ShareLinkResponse"]

/** A roster read through its share link: the owner's live roster, in-game name and sync time. */
export type SharedRoster = S["SharedRosterResponse"]

/** The route segment of each kind in `me/share-links/{kind}`. */
export const shareLinkSegment = {
  Roster: "roster",
} as const satisfies Record<ShareLinkKind, string>

/** The issue codes the share link endpoints answer with. */
export const shareLinkIssues = {
  notSynced: "playerDataNotSynced",
} as const
