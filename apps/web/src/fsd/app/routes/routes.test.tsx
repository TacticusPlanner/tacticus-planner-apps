import { isValidElement, Suspense } from "react"
import type { ReactNode } from "react"
import {
  MemoryRouter,
  Navigate,
  Route,
  Routes,
  matchRoutes,
  useLocation,
} from "react-router"
import type { RouteObject } from "react-router"
import { describe, expect, it, vi } from "vitest"

import { InteractionStatus } from "@azure/msal-browser"

import {
  isFixedParamValue,
  redirectOnlyHandle,
  reportedQueryTab,
} from "@/shared/analytics"
import { render, screen } from "@/test/render"

vi.mock("@azure/msal-react", () => ({
  useIsAuthenticated: () => false,
  useMsal: () => ({
    inProgress: InteractionStatus.None,
    instance: { getAllAccounts: () => [] },
  }),
}))

import { routes } from "./routes"

function findRoute(tree: RouteObject[], path: string): RouteObject | undefined {
  for (const route of tree) {
    if (route.path === path) return route
    const nested = route.children && findRoute(route.children, path)
    if (nested) return nested
  }
  return undefined
}

function flatten(tree: RouteObject[]): RouteObject[] {
  return tree.flatMap((route) => [route, ...flatten(route.children ?? [])])
}

function Probe() {
  const { pathname, search } = useLocation()
  return <div data-testid="probe">{`${pathname}${search}`}</div>
}

function renderSection(path: string, element: ReactNode, entry: string) {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route element={<Probe />} path="/" />
        <Route element={element} path={`${path}/*`} />
      </Routes>
    </MemoryRouter>
  )
}

describe("app routes", () => {
  it.each(["/privacy", "/terms"])(
    "serves %s beside the landing page, outside the app shell and its guards",
    (path) => {
      const publicRoutes = routes[0]?.children ?? []

      expect(publicRoutes.map((route) => route.path)).toContain(path)
      expect(publicRoutes.map((route) => route.path)).toContain("/")
      // The shell route is pathless; the page must not be nested under it (that would add the gate).
      const shell = publicRoutes.find(
        (route) => route.path === undefined && route.errorElement !== undefined
      )
      expect(shell?.children?.some((route) => route.path === path)).toBe(false)
    }
  )

  it("serves /connect outside the app shell", () => {
    const shell = (routes[0]?.children ?? []).find(
      (route) => route.path === undefined && route.errorElement !== undefined
    )

    expect(findRoute(routes, "/connect")).toBeDefined()
    expect(findRoute(shell?.children ?? [], "/connect")).toBeUndefined()
  })

  it("reports no page view for any route that only redirects", () => {
    const redirectOnly = flatten(routes).filter(
      (route) =>
        isValidElement(route.element) && route.element.type === Navigate
    )

    // The bare /dailies, /library, /plan, /guild, /guild/settings, /guild/war, /my-game/inventory and
    // /my-game/items, and the old /dailies/shops.
    expect(redirectOnly).toHaveLength(9)
    for (const route of redirectOnly) {
      expect(route.handle).toBe(redirectOnlyHandle)
    }
    // The bare /plan/survival and an unknown Survival tab redirect through a component that keeps
    // `?event=`.
    const survival = findRoute(routes, "/plan/survival")?.children ?? []
    const survivalRedirects = survival.filter(
      (route) => route.index === true || route.path === "*"
    )
    expect(survivalRedirects).toHaveLength(2)
    for (const route of survivalRedirects) {
      expect(route.handle).toBe(redirectOnlyHandle)
    }
    // The bare /guild/raid too, which redirects to the role's first page once the settings load.
    const raid = findRoute(routes, "/guild")?.children?.find(
      (route) => route.path === "raid"
    )
    const raidIndex = raid?.children?.find((route) => route.index)
    expect(raidIndex?.handle).toBe(redirectOnlyHandle)
    // The bare /my-game too, whose redirect is wrapped in the public-page guard.
    const myGameIndex = findRoute(routes, "/my-game")?.children?.find(
      (route) => route.index
    )
    expect(myGameIndex?.handle).toBe(redirectOnlyHandle)
  })

  it("registers /legendary-events with the hub and the event page as children", () => {
    const section = findRoute(routes, "/legendary-events")
    expect(section?.children?.map((child) => child.path ?? "index")).toEqual([
      "index",
      "master-table",
      "tier-list",
      ":eventId/plan/edit",
      ":eventId/:tab?",
    ])
    expect(findRoute(routes, "/events")).toBeUndefined()
  })

  it("lets analytics name the event page's tab but not the event", () => {
    const section = findRoute(routes, "/legendary-events")
    const eventPage = section?.children?.find(
      (child) => child.path === ":eventId/:tab?"
    )
    expect(isFixedParamValue(eventPage?.handle, "tab", "run")).toBe(true)
    expect(isFixedParamValue(eventPage?.handle, "tab", "typed")).toBe(false)
    expect(isFixedParamValue(eventPage?.handle, "eventId", "run")).toBe(false)
  })

  it.each([
    ["/legendary-events/tier-list", "?list=enemies", "enemies"],
    ["/library/characters/bloodDante", "?tab=rankup", "rankup"],
    [
      "/library/machines-of-war/astraOrdnanceBattery",
      "?tab=upgrades",
      "upgrades",
    ],
    ["/library/raid-bosses", "?tab=meta", "meta"],
    ["/library/raid-bosses/Hive", "?tab=seasons", "seasons"],
    ["/library/shops", "?shop=war", "war"],
    ["/plan/campaign-events", "?track=extremis", "extremis"],
    ["/plan/event-shop/anniversary", "?tab=missions", "missions"],
  ])("lets analytics name the query tab of %s", (pathname, search, tab) => {
    const handle = matchRoutes(routes, pathname)?.at(-1)?.route.handle
    expect(reportedQueryTab(handle, search)).toBe(tab)
    expect(reportedQueryTab(handle, "")).toBeNull()
  })

  it("keeps the guild boundary on the Guild group and serves Guild War beside it", () => {
    const section = findRoute(routes, "/guild")
    const [guildGroup, raid, war] = section?.children ?? []
    // Pathless: Members and Settings stay at /guild/members and /guild/settings, inside the
    // boundary element; Guild Raid and Guild War are siblings, outside it.
    expect(guildGroup?.path).toBeUndefined()
    expect(guildGroup?.children?.map((child) => child.path ?? "index")).toEqual(
      ["index", "members", "settings"]
    )
    expect(raid?.path).toBe("raid")

    expect(raid?.children?.map((child) => child.path ?? "index")).toEqual([
      "index",
      "your-overview",
      "damage",
      "leaderboard",
      "loops",
      "performance",
      "*",
    ])
    expect(war?.path).toBe("war")
    expect(war?.children?.map((child) => child.path ?? "index")).toEqual([
      "index",
      "offense",
      "history",
    ])
  })

  it.each([
    ["/plan", "/plan/goals"],
    ["/legendary-events", "/legendary-events/astarLysander"],
    ["/guild", "/guild/war/offense"],
  ])("bounces an anonymous visitor from %s to sign-in", (path, entry) => {
    renderSection(path, findRoute(routes, path)?.element, entry)

    expect(screen.getByTestId("probe")).toHaveTextContent(
      `/?next=${encodeURIComponent(entry)}`
    )
  })

  it("registers /my-game with Collection as its default child and no /progress", () => {
    const section = findRoute(routes, "/my-game")
    expect(section?.children?.map((child) => child.path ?? "index")).toEqual([
      "index",
      "collection",
      "inventory",
      "items",
      "campaigns",
      "campaign-events",
      "incursions",
      "teams",
      "onslaught",
    ])
    expect(findRoute(routes, "/progress")).toBeUndefined()
  })

  function renderMyGameChild(childPath: string) {
    const section = findRoute(routes, "/my-game")
    const child = section?.children?.find((route) => route.path === childPath)
    const entry = `/my-game/${childPath}`
    render(
      <MemoryRouter initialEntries={[entry]}>
        <Suspense fallback={null}>
          <Routes>
            <Route element={<Probe />} path="/" />
            <Route element={child?.element} path={entry} />
          </Routes>
        </Suspense>
      </MemoryRouter>
    )
    return entry
  }

  it.each([
    "onslaught",
    "inventory",
    "items",
    "campaigns",
    "campaign-events",
    "teams",
  ])(
    "bounces an anonymous visitor from /my-game/%s to sign-in",
    (childPath) => {
      const entry = renderMyGameChild(childPath)

      expect(screen.getByTestId("probe")).toHaveTextContent(
        `/?next=${encodeURIComponent(entry)}`
      )
    }
  )

  it("lets an anonymous visitor open /my-game/collection", async () => {
    renderMyGameChild("collection")

    // Give the lazy page a chance to resolve; no sign-in redirect may happen.
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByTestId("probe")).not.toBeInTheDocument()
  })
})
