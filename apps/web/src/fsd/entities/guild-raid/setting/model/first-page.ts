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

/** The Guild Raid pages the app has built, in rail order. */
export const BUILT_PAGES = [
  "overview",
  "yourOverview",
  "damage",
  "leaderboard",
  "loops",
  "performance",
  "history",
  "tokens",
] as const satisfies readonly GuildRaidPage[]
export type BuiltGuildRaidPage = (typeof BUILT_PAGES)[number]

/** What a page that ignores the Season select shows in it, and whether it still uses the filters. */
export type SeasonlessControls = {
  season: "last12" | "live"
  filters: boolean
}

/** The built pages with their own read instead of the season's summary: the layout disables Season on them, and
 *  Filters where they don't apply, and skips "No hits in this season". Every other page uses both controls. */
const SEASONLESS_PAGES = {
  overview: { season: "live", filters: false },
  history: { season: "last12", filters: true },
  tokens: { season: "last12", filters: false },
} as const satisfies Partial<Record<BuiltGuildRaidPage, SeasonlessControls>>

type SeasonlessPage = keyof typeof SEASONLESS_PAGES

export const isSeasonlessPage = (
  page: BuiltGuildRaidPage | null
): page is SeasonlessPage =>
  page !== null && Object.hasOwn(SEASONLESS_PAGES, page)

export const seasonlessControls = (page: SeasonlessPage): SeasonlessControls =>
  SEASONLESS_PAGES[page]

const PATHS = {
  overview: "overview",
  yourOverview: "your-overview",
  damage: "damage",
  leaderboard: "leaderboard",
  loops: "loops",
  performance: "performance",
  history: "history",
  tokens: "tokens",
} as const satisfies Record<BuiltGuildRaidPage, string>

/** A built page's URL segment under `/guild/raid/`: API page ids are camelCase, paths kebab-case. */
export const pagePath = (page: BuiltGuildRaidPage) => PATHS[page]

/** The built page a `/guild/raid/` segment opens, or null for any other segment. */
export const pageOfPath = (path: string | undefined) =>
  BUILT_PAGES.find((page) => PATHS[page] === path) ?? null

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
 * Members setting for Members. A page this version of the app does not know, or one hidden from the role,
 * opens the role's first visible page instead. `null` only if no built page is visible.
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
