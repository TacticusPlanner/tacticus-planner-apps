import type { ApiSchemas } from "@/shared/api"

import type {
  GuildRaidPage,
  GuildRaidSettings,
} from "../api/guild-raid-settings.api"

type GuildRole = ApiSchemas["GuildRole"]
/** Read-only, so callers can pass literal lists. */
type HiddenPages = {
  readonly [
    Group in keyof GuildRaidSettings["hiddenPages"]
  ]: readonly GuildRaidPage[]
}

/** The Guild Raid pages the app has built, in rail order; Slice 6 extends it. */
export const BUILT_PAGES = [
  "damage",
  "leaderboard",
  "loops",
] as const satisfies readonly GuildRaidPage[]
type BuiltGuildRaidPage = (typeof BUILT_PAGES)[number]

export const isBuiltPage = (page: GuildRaidPage): page is BuiltGuildRaidPage =>
  (BUILT_PAGES as readonly GuildRaidPage[]).includes(page)

/** Everyone with raid access sees Your overview; no setting hides it. */
export const canHidePage = (page: GuildRaidPage) => page !== "yourOverview"

/**
 * The pages the guild hides from `role`: Officers and Members each have a list; Leaders and Co-Leaders
 * see every page.
 */
export function hiddenPagesFor(
  hiddenPages: HiddenPages,
  role: GuildRole
): readonly GuildRaidPage[] {
  const hidden =
    role === "Officer"
      ? hiddenPages.officers
      : role === "Member"
        ? hiddenPages.members
        : []
  return hidden.filter(canHidePage)
}

/** The built pages `role` sees, in rail order. */
export function visiblePagesFor(
  hiddenPages: HiddenPages,
  role: GuildRole
): BuiltGuildRaidPage[] {
  const hidden = hiddenPagesFor(hiddenPages, role)
  return BUILT_PAGES.filter((page) => !hidden.includes(page))
}

/**
 * Where `/guild/raid` opens for `role`: the Leaders setting for Leaders, Co-Leaders and Officers, the
 * Members setting for Members. A page the app has not built yet, or one hidden from the role, opens the
 * role's first visible page instead; `null` when the guild hides every built page from the role.
 */
export function firstPageFor(
  settings: {
    readonly firstPage: Readonly<GuildRaidSettings["firstPage"]>
    readonly hiddenPages: HiddenPages
  },
  role: GuildRole
): BuiltGuildRaidPage | null {
  const visible = visiblePagesFor(settings.hiddenPages, role)
  const page =
    role === "Member" ? settings.firstPage.members : settings.firstPage.leaders
  return isBuiltPage(page) && visible.includes(page)
    ? page
    : (visible[0] ?? null)
}
