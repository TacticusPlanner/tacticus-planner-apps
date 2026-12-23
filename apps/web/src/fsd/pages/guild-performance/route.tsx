// This is the route-config module (it exports the `routes` array, not a component), so Fast Refresh's
// "only export components" rule does not apply.
/* eslint-disable react-refresh/only-export-components */
import { lazy } from "react"
import type { RouteObject } from "react-router"

import { redirectOnlyHandle } from "@/shared/analytics"
import { preloadOnMatch } from "@/shared/lib"

// The group layout, lazy-loaded by app/routes.tsx (exported from here so the page's public API never
// statically pulls the layout into the entry chunk).
const loadLayout = () =>
  import("./ui/guild-performance-layout").then((m) => ({
    default: m.GuildPerformanceLayout,
  }))
export const GuildPerformanceLayout = lazy(loadLayout)
export const preloadGuildPerformanceLayout = preloadOnMatch(loadLayout)

const loadDamage = () =>
  import("./ui/damage/damage-tab").then((m) => ({ default: m.DamageTab }))
const DamageTab = lazy(loadDamage)
const loadLeaderboard = () =>
  import("./ui/leaderboard/leaderboard-tab").then((m) => ({
    default: m.LeaderboardTab,
  }))
const LeaderboardTab = lazy(loadLeaderboard)
const loadLanding = () =>
  import("./ui/guild-raid-landing").then((m) => ({
    default: m.GuildRaidLanding,
  }))
const GuildRaidLanding = lazy(loadLanding)
const loadLoops = () =>
  import("./ui/loops/loops-tab").then((m) => ({ default: m.LoopsTab }))
const LoopsTab = lazy(loadLoops)
const loadYourOverview = () =>
  import("./ui/your-overview/your-overview-tab").then((m) => ({
    default: m.YourOverviewTab,
  }))
const YourOverviewTab = lazy(loadYourOverview)
const loadPerformance = () =>
  import("./ui/performance/performance-tab").then((m) => ({
    default: m.PerformanceTab,
  }))
const PerformanceTab = lazy(loadPerformance)
const loadTokens = () =>
  import("./ui/tokens/tokens-tab").then((m) => ({ default: m.TokensTab }))
const TokensTab = lazy(loadTokens)
const loadOverview = () =>
  import("./ui/overview/overview-tab").then((m) => ({
    default: m.OverviewTab,
  }))
const OverviewTab = lazy(loadOverview)
const loadHistory = () =>
  import("./ui/history/history-tab").then((m) => ({ default: m.HistoryTab }))
const HistoryTab = lazy(loadHistory)

// Nested under "/guild/raid" — see app/routes.tsx, which owns the path, the layout element and the
// ProtectedRoute wrapping, and splices this array in as `children`. An unknown tab renders nothing here:
// the layout redirects it to Damage, keeping the query. Paths are `pagePath()`'s (kebab-case). The index opens the role's first page.
export const routes: RouteObject[] = [
  {
    index: true,
    element: <GuildRaidLanding />,
    loader: preloadOnMatch(loadLanding),
    // Only redirects: no page view of its own.
    handle: redirectOnlyHandle,
  },
  {
    path: "overview",
    element: <OverviewTab />,
    loader: preloadOnMatch(loadOverview),
  },
  {
    path: "your-overview",
    element: <YourOverviewTab />,
    loader: preloadOnMatch(loadYourOverview),
  },
  {
    path: "damage",
    element: <DamageTab />,
    loader: preloadOnMatch(loadDamage),
  },
  {
    path: "leaderboard",
    element: <LeaderboardTab />,
    loader: preloadOnMatch(loadLeaderboard),
  },
  { path: "loops", element: <LoopsTab />, loader: preloadOnMatch(loadLoops) },
  {
    path: "performance",
    element: <PerformanceTab />,
    loader: preloadOnMatch(loadPerformance),
  },
  {
    path: "history",
    element: <HistoryTab />,
    loader: preloadOnMatch(loadHistory),
  },
  {
    path: "tokens",
    element: <TokensTab />,
    loader: preloadOnMatch(loadTokens),
  },
  { path: "*", element: null, handle: redirectOnlyHandle },
]
