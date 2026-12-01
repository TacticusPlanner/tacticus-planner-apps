// This is the route-config module (it exports the `routes` array, not a component), so Fast Refresh's
// "only export components" rule does not apply.
/* eslint-disable react-refresh/only-export-components */
import { lazy } from "react"
import { Navigate } from "react-router"
import type { RouteObject } from "react-router"

import { redirectOnlyHandle } from "@/shared/analytics"
import { FeatureGate } from "@/shared/feature-flags"
import { preloadOnMatch } from "@/shared/lib"

// The section layout, lazy-loaded by app/routes.tsx (exported from here so the page's public API
// never statically pulls the layout into the entry chunk).
const loadGuildPage = () =>
  import("./ui/guild-page").then((m) => ({ default: m.GuildPage }))
export const GuildPage = lazy(loadGuildPage)
export const preloadGuildPage = preloadOnMatch(loadGuildPage)

const loadGuildMembersRoute = () =>
  import("./ui/guild-members-route").then((m) => ({
    default: m.GuildMembersRoute,
  }))
const GuildMembersRoute = lazy(loadGuildMembersRoute)

// Ships in the Guild page chunk rather than its own: a chunk that uses `useMutation` without
// `useQuery` makes Rollup split react-query's shared `Removable` base out of the startup graph's
// `useQuery` chunk, which costs startup bytes (see scripts/bundle-budget.mjs).
const loadGuildSettingsRoute = () =>
  import("./ui/guild-page").then((m) => ({
    default: m.GuildSettingsRoute,
  }))
const GuildSettingsRoute = lazy(loadGuildSettingsRoute)
// The categories ship in the same chunk as the Settings layout.
const GuildSettingsGeneral = lazy(() =>
  import("./ui/guild-page").then((m) => ({ default: m.GuildSettingsGeneral }))
)
const GuildSettingsRaid = lazy(() =>
  import("./ui/guild-page").then((m) => ({ default: m.GuildSettingsRaid }))
)
const GuildSettingsPersonal = lazy(() =>
  import("./ui/guild-page").then((m) => ({ default: m.GuildSettingsPersonal }))
)

// Nested under "/guild" — see app/routes.tsx, which owns the top-level path, the layout element,
// and the ProtectedRoute wrapping, and just splices this array in as `children`.
export const routes: RouteObject[] = [
  {
    index: true,
    element: <Navigate replace to="/guild/members" />,
    handle: redirectOnlyHandle,
  },
  {
    path: "members",
    element: <GuildMembersRoute />,
    loader: preloadOnMatch(loadGuildMembersRoute),
  },
  {
    path: "settings",
    element: <GuildSettingsRoute />,
    loader: preloadOnMatch(loadGuildSettingsRoute),
    children: [
      {
        index: true,
        element: <Navigate replace to="/guild/settings/general" />,
        handle: redirectOnlyHandle,
      },
      { path: "general", element: <GuildSettingsGeneral /> },
      // Raid and Personal are behind the GuildRaidPerformance flag, like their tabs: once the flags
      // fetch settles with it off, they fall back to General.
      {
        path: "raid",
        element: (
          <FeatureGate
            fallback={<Navigate replace to="/guild/settings/general" />}
            flag="GuildRaidPerformance"
            pending={null}
          >
            <GuildSettingsRaid />
          </FeatureGate>
        ),
      },
      {
        path: "personal",
        element: (
          <FeatureGate
            fallback={<Navigate replace to="/guild/settings/general" />}
            flag="GuildRaidPerformance"
            pending={null}
          >
            <GuildSettingsPersonal />
          </FeatureGate>
        ),
      },
    ],
  },
]
