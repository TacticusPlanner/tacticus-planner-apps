// Its own module, free of other imports: the route config reads the tabs too, and is in the entry chunk.

/** The page's tab strip (design D3): Overview (lane summary, notes), Teams (the Event board with
 *  every lane's teams, then the eligibility leaderboard), Plan (forecast, token plan, upgrade
 *  impact, battles) and the run tab (Current, Next or Last run by lifecycle: next tokens, run
 *  status, progress grid, last run). */
export const LEGENDARY_EVENT_TABS = [
  "overview",
  "teams",
  "progress",
  "plan",
  "run",
  "leaderboards",
] as const

export type LegendaryEventTab = (typeof LEGENDARY_EVENT_TABS)[number]
