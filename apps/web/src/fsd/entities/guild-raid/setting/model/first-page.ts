import type { ApiSchemas } from "@/shared/api"

import type {
  GuildRaidFirstPage,
  GuildRaidPage,
} from "../api/guild-raid-settings.api"

type GuildRole = ApiSchemas["GuildRole"]

/** The Guild Raid pages the app has built, in rail order; Slice 6 extends it. */
export const BUILT_PAGES = [
  "damage",
  "leaderboard",
  "loops",
] as const satisfies readonly GuildRaidPage[]
type BuiltGuildRaidPage = (typeof BUILT_PAGES)[number]

export const isBuiltPage = (page: GuildRaidPage): page is BuiltGuildRaidPage =>
  (BUILT_PAGES as readonly GuildRaidPage[]).includes(page)

/**
 * Where `/guild/raid` opens for `role`: the Leaders setting for Leaders, Co-Leaders and Officers, the
 * Members setting for Members. A page the app has not built yet opens Damage.
 */
export function firstPageFor(
  firstPage: GuildRaidFirstPage,
  role: GuildRole
): BuiltGuildRaidPage {
  const page = role === "Member" ? firstPage.members : firstPage.leaders
  return isBuiltPage(page) ? page : "damage"
}
