import { useOutletContext } from "react-router"

import type { BuiltGuildRaidPage } from "@/entities/guild-raid/setting"
import type {
  GuildRaidFilterRequest,
  GuildRaidSummary,
  RaidAccessFlags,
} from "@/entities/guild-raid/performance"

import type { PerformanceView } from "./performance-filters"

/** What the layout hands each tab: the view, the summary it read for it, and the caller's access. */
export type PerformanceContext = {
  view: PerformanceView
  /**
   * Changes the view. `"back"` marks an explicit return to Whole guild (Back to whole guild), which
   * goes back in the history when the player was opened from it; any other change replaces the entry.
   */
  setView: (update: Partial<PerformanceView>, how?: "back") => void
  /** The filter an omitted key means: the guild's default, else the automatic one. Clearing goes back to it. */
  base: GuildRaidFilterRequest
  /** The summary for `view` (season resolved, filter echoed). */
  summary: GuildRaidSummary
  flags: RaidAccessFlags
  locale: string
}

/** What the layout hands a page with its own read (Overview, History, Tokens): no summary, which it
 *  doesn't wait for. Only History uses the view's filter and player. */
export type SeasonlessContext = Omit<PerformanceContext, "summary">

export const useSeasonlessContext = () => useOutletContext<SeasonlessContext>()

export const usePerformanceContext = () =>
  useOutletContext<PerformanceContext>()

/** A Guild Raid page the app has built, by its API page id. */
export type PerformanceTab = BuiltGuildRaidPage
