import { useOutletContext } from "react-router"

import type {
  GuildRaidFilterRequest,
  GuildRaidSummary,
  RaidAccessFlags,
} from "@/entities/guild-raid/performance"

import type { PerformanceView } from "./performance-filters"

/** What the layout hands each tab: the view, the summary it read for it, and the caller's access. */
export type PerformanceContext = {
  view: PerformanceView
  setView: (update: Partial<PerformanceView>) => void
  /** The filter an omitted key means: the guild's default, else the automatic one. Clearing goes back to it. */
  base: GuildRaidFilterRequest
  /** The summary for `view` (season resolved, filter echoed). */
  summary: GuildRaidSummary
  flags: RaidAccessFlags
  locale: string
}

export const usePerformanceContext = () =>
  useOutletContext<PerformanceContext>()

export const TABS = ["damage", "leaderboard", "loops"] as const
export type PerformanceTab = (typeof TABS)[number]
