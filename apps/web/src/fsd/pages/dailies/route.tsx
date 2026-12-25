/* eslint-disable react-refresh/only-export-components */
import { lazy } from "react"
import { Navigate, useLocation, useParams } from "react-router"
import type { RouteObject } from "react-router"

import { redirectOnlyHandle, tabQueryHandle } from "@/shared/analytics"
import { preloadOnMatch } from "@/shared/lib"

import { EVENT_SHOP_TABS } from "./model/event-shop-route"

// The section layout, lazy-loaded by app/routes.tsx (exported from here so the page's public API
// never statically pulls the layout into the entry chunk).
const loadDailiesLayout = () =>
  import("./ui/dailies-layout").then((m) => ({ default: m.DailiesLayout }))
export const DailiesLayout = lazy(loadDailiesLayout)
export const preloadDailiesLayout = preloadOnMatch(loadDailiesLayout)

const loadTodayPage = () =>
  import("./ui/today-page").then((module) => ({ default: module.TodayPage }))
const TodayPage = lazy(loadTodayPage)
const loadHsePage = () =>
  import("./ui/hse-page").then((module) => ({ default: module.HsePage }))
const HsePage = lazy(loadHsePage)
const loadHrePage = () =>
  import("./ui/hre-page").then((module) => ({ default: module.HrePage }))
const HrePage = lazy(loadHrePage)
const loadQuestPage = () =>
  import("./ui/quest-page").then((module) => ({ default: module.QuestPage }))
const QuestPage = lazy(loadQuestPage)
const loadGuildRaidsPage = () =>
  import("./ui/guild-raids/guild-raids-page").then((module) => ({
    default: module.GuildRaidsPage,
  }))
const GuildRaidsPage = lazy(loadGuildRaidsPage)
const loadEventShopPage = () =>
  import("./ui/event-shop/event-shop-page").then((module) => ({
    default: module.EventShopPage,
  }))
const EventShopPage = lazy(loadEventShopPage)

export const routes: RouteObject[] = [
  {
    index: true,
    element: <Navigate replace to="/dailies/raids" />,
    handle: redirectOnlyHandle,
  },
  // Raids is the Today page itself: the multi-day plan lives at Plan > Schedule.
  {
    path: "raids",
    element: <TodayPage />,
    loader: preloadOnMatch(loadTodayPage),
  },
  { path: "hse", element: <HsePage />, loader: preloadOnMatch(loadHsePage) },
  { path: "hre", element: <HrePage />, loader: preloadOnMatch(loadHrePage) },
  {
    path: "quest",
    element: <QuestPage />,
    loader: preloadOnMatch(loadQuestPage),
  },
  // Shop recommendations now sit on the Raids tab; old Shops links and bookmarks land there.
  {
    path: "shops",
    element: <Navigate replace to="/dailies/raids" />,
    handle: redirectOnlyHandle,
  },
  // Event shop moved to Plan; old links and bookmarks land there with their event, day and tab.
  {
    path: "event-shop",
    element: <EventShopRedirect />,
    handle: redirectOnlyHandle,
  },
  {
    path: "event-shop/:eventId",
    element: <EventShopRedirect />,
    handle: redirectOnlyHandle,
  },
  {
    path: "guild-raids",
    element: <GuildRaidsPage />,
    loader: preloadOnMatch(loadGuildRaidsPage),
  },
]

/** `/dailies/event-shop[/:eventId]` -> `/plan/event-shop[/:eventId]`, keeping the query (`?day=`, `?tab=`). */
function EventShopRedirect() {
  const { eventId } = useParams()
  const { search } = useLocation()
  const path = eventId
    ? `/plan/event-shop/${encodeURIComponent(eventId)}`
    : "/plan/event-shop"
  return <Navigate replace to={`${path}${search}`} />
}

// Plan › Event shop, mounted by app/routes.tsx at `/plan/event-shop` under `DailiesLayout`, which
// carries the project filter its Coverage panel reads. The bare path picks the default event
// (EventShopPage redirects to it), so only that event's page reports a page_view. The bare path
// shows content of its own only when there is no event shop or they fail to load, uncounted.
export const eventShopRoutes: RouteObject[] = [
  {
    index: true,
    element: <EventShopPage />,
    loader: preloadOnMatch(loadEventShopPage),
    handle: redirectOnlyHandle,
  },
  {
    path: ":eventId",
    element: <EventShopPage />,
    loader: preloadOnMatch(loadEventShopPage),
    handle: tabQueryHandle({
      param: "tab",
      tabs: EVENT_SHOP_TABS,
      defaultTab: "shop",
    }),
  },
]
