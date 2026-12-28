import { render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { CurrentUserState } from "@/entities/account"
import type { AnalyticsEvent } from "@/shared/analytics"

const isAuthenticated = vi.fn(() => true)
vi.mock("@azure/msal-react", () => ({
  useIsAuthenticated: () => isAuthenticated(),
}))

const useCurrentUserMock = vi.fn<() => { state: CurrentUserState }>(() => ({
  state: { status: "idle" },
}))
vi.mock("@/entities/account", () => ({
  useCurrentUser: () => useCurrentUserMock(),
}))

const isMobile = vi.fn(() => false)
vi.mock("@workspace/ui/hooks/use-mobile", () => ({
  useIsMobile: () => isMobile(),
}))

type Match = {
  pathname: string
  params: Record<string, string | undefined>
  handle?: unknown
}
const matches = vi.fn<() => Match[]>(() => [])
const search = vi.fn(() => "")
vi.mock("react-router", () => ({
  useMatches: () => matches(),
  useLocation: () => ({ search: search() }),
}))

const identifyUser = vi.fn()
const clearIdentity = vi.fn()
const captureEvent = vi.fn()
const isReady = vi.fn(() => true)
vi.mock("@/shared/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/analytics")>()),
  AnalyticsProvider: ({ children }: { children: React.ReactNode }) => children,
  useAnalyticsActions: () => ({
    isReady: isReady(),
    identifyUser,
    clearIdentity,
    captureEvent,
  }),
}))

import {
  fixedParamsHandle,
  redirectOnlyHandle,
  tabQueryHandle,
} from "@/shared/analytics"
import { reportError } from "@/shared/lib"

import { PostHogProvider } from "./posthog-provider"

function successState(analyticsId: string | undefined): CurrentUserState {
  return {
    status: "success",
    user: {
      applicationUserId: "app-user-1",
      displayName: "Test User",
      suggestedDisplayName: null,
      hasCompletedOnboarding: true,
      tacticusApiKeyMasked: null,
      tacticusUserIdMasked: null,
      tacticusUserId: null,
      // Cast past the type to simulate an apps-deployed-before-api response missing the field.
      analyticsId: analyticsId as unknown as string,
    },
  }
}

function renderProvider(routeGroup: string | undefined = "/library") {
  return render(
    <PostHogProvider routeGroup={routeGroup}>
      <div>content</div>
    </PostHogProvider>
  )
}

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllEnvs()
  isAuthenticated.mockReturnValue(true)
  isMobile.mockReturnValue(false)
  isReady.mockReturnValue(true)
  matches.mockReturnValue([])
  search.mockReturnValue("")
})

describe("PostHogProvider identity lifecycle", () => {
  it("identifies the user once signed in and their analytics id has resolved", () => {
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-1"),
    })

    renderProvider()

    expect(identifyUser).toHaveBeenCalledWith("analytics-id-1")
    expect(clearIdentity).not.toHaveBeenCalled()
  })

  it("clears identity when signed out", () => {
    isAuthenticated.mockReturnValue(false)
    useCurrentUserMock.mockReturnValue({ state: { status: "idle" } })

    renderProvider()

    expect(clearIdentity).toHaveBeenCalledTimes(1)
    expect(identifyUser).not.toHaveBeenCalled()
  })

  it("does not identify while authenticated but the account is still loading", () => {
    useCurrentUserMock.mockReturnValue({ state: { status: "loading" } })

    renderProvider()

    expect(identifyUser).not.toHaveBeenCalled()
    expect(clearIdentity).toHaveBeenCalledTimes(1)
  })

  it("does not identify when the account fails to load", () => {
    useCurrentUserMock.mockReturnValue({
      state: { status: "error", error: new Error("network down") },
    })

    renderProvider()

    expect(identifyUser).not.toHaveBeenCalled()
    expect(clearIdentity).toHaveBeenCalledTimes(1)
  })

  it("treats a missing analyticsId exactly like an unresolved account (apps deployed before api)", () => {
    useCurrentUserMock.mockReturnValue({ state: successState(undefined) })

    renderProvider()

    expect(identifyUser).not.toHaveBeenCalled()
    expect(clearIdentity).toHaveBeenCalledTimes(1)
  })

  it("switches identity cleanly when user A signs out and user B signs in", () => {
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-a"),
    })
    const { rerender } = renderProvider()
    expect(identifyUser).toHaveBeenCalledWith("analytics-id-a")

    isAuthenticated.mockReturnValue(false)
    useCurrentUserMock.mockReturnValue({ state: { status: "idle" } })
    rerender(
      <PostHogProvider routeGroup="/library">
        <div>content</div>
      </PostHogProvider>
    )
    expect(clearIdentity).toHaveBeenCalledTimes(1)

    isAuthenticated.mockReturnValue(true)
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-b"),
    })
    rerender(
      <PostHogProvider routeGroup="/library">
        <div>content</div>
      </PostHogProvider>
    )

    expect(identifyUser).toHaveBeenCalledWith("analytics-id-b")
    // Never attributed to A once B is the identified user.
    expect(identifyUser).not.toHaveBeenLastCalledWith("analytics-id-a")
  })
})

/** The event page's match, as `pages/legendary-events/route.tsx` declares it. */
function eventTab(eventId: string, tab?: string) {
  return [
    {
      pathname: ["/legendary-events", eventId, tab].filter(Boolean).join("/"),
      params: { eventId, tab },
      handle: fixedParamsHandle({ tab: ["plan", "run"] }),
    },
  ]
}

const reportedRoutes = () =>
  captureEvent.mock.calls.map(
    ([event]) => (event as { routePattern: string }).routePattern
  )

describe("PostHogProvider page-view capture", () => {
  it("reports the matched route pattern, not the parameter value, for identified users", () => {
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-1"),
    })
    matches.mockReturnValue([
      {
        pathname: "/library/characters/abc-123",
        params: { entityId: "abc-123" },
      },
    ])

    renderProvider("/library")

    expect(captureEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "page_view",
        routePattern: "/library/characters/:entityId",
      })
    )
    const [event] = captureEvent.mock.calls[0] as [AnalyticsEvent]
    expect(JSON.stringify(event)).not.toContain("abc-123")
  })

  it("reports no page_view for a redirect-only route, only for the page it sends the user on to", () => {
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-1"),
    })
    matches.mockReturnValue([
      { pathname: "/plan", params: {} },
      { pathname: "/plan/", params: {}, handle: redirectOnlyHandle },
    ])
    const { rerender } = renderProvider("/plan")
    expect(captureEvent).not.toHaveBeenCalled()

    matches.mockReturnValue([
      { pathname: "/plan", params: {} },
      { pathname: "/plan/goals", params: {} },
    ])
    rerender(
      <PostHogProvider routeGroup="/plan">
        <div>content</div>
      </PostHogProvider>
    )

    expect(captureEvent).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: "page_view",
        routePattern: "/plan/goals",
      })
    )
  })

  it("redacts a multi-segment catch-all match instead of leaking the raw unmatched path", () => {
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-1"),
    })
    matches.mockReturnValue([
      {
        pathname: "/library/characters/abc-123/extra",
        params: { "*": "library/characters/abc-123/extra" },
      },
    ])

    renderProvider("/library")

    const [event] = captureEvent.mock.calls[0] as [AnalyticsEvent]
    expect(event).toMatchObject({ type: "page_view", routePattern: "/*" })
    expect(JSON.stringify(event)).not.toContain("abc-123")
  })

  describe("on a route whose tab comes from a fixed list", () => {
    it("reports each tab as its own route, with the id still a placeholder", () => {
      useCurrentUserMock.mockReturnValue({
        state: successState("analytics-id-1"),
      })
      matches.mockReturnValue(eventTab("shadowsun"))
      const { rerender } = renderProvider("/legendary-events")
      for (const tab of ["run", "plan"]) {
        matches.mockReturnValue(eventTab("shadowsun", tab))
        rerender(
          <PostHogProvider routeGroup="/legendary-events">
            <div>content</div>
          </PostHogProvider>
        )
      }

      expect(reportedRoutes()).toEqual([
        "/legendary-events/:eventId",
        "/legendary-events/:eventId/run",
        "/legendary-events/:eventId/plan",
      ])
    })

    it("keeps the placeholder for a value outside the list", () => {
      useCurrentUserMock.mockReturnValue({
        state: successState("analytics-id-1"),
      })
      matches.mockReturnValue(eventTab("shadowsun", "typed-by-hand"))

      renderProvider("/legendary-events")

      expect(reportedRoutes()).toEqual(["/legendary-events/:eventId/:tab"])
    })
  })

  it("reports a tab kept in the query as its own route, without the query", () => {
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-1"),
    })
    matches.mockReturnValue([
      {
        pathname: "/library/raid-bosses/Hive",
        params: { entityId: "Hive" },
        handle: tabQueryHandle({
          param: "tab",
          tabs: ["details", "meta"],
          defaultTab: "details",
        }),
      },
    ])
    const { rerender } = renderProvider("/library")
    // The default tab spelled out, and a value that is no tab, are still the same route.
    for (const query of ["?tab=details", "?tab=typed", "?tab=meta&season=s1"]) {
      search.mockReturnValue(query)
      rerender(
        <PostHogProvider routeGroup="/library">
          <div>content</div>
        </PostHogProvider>
      )
    }

    expect(reportedRoutes()).toEqual([
      "/library/raid-bosses/:entityId",
      "/library/raid-bosses/:entityId/meta",
    ])
  })

  it("derives route_group from the routeGroup prop, one per top-level section", () => {
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-1"),
    })
    matches.mockReturnValue([{ pathname: "/plan/goals", params: {} }])

    renderProvider("/plan")

    expect(captureEvent).toHaveBeenCalledWith(
      expect.objectContaining({ routeGroup: "/plan" })
    )
  })

  it("reports view_mode below and at/above the mobile breakpoint", () => {
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-1"),
    })
    matches.mockReturnValue([{ pathname: "/home", params: {} }])

    isMobile.mockReturnValue(true)
    renderProvider("/home")
    expect(captureEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ viewMode: "mobile" })
    )

    captureEvent.mockClear()
    matches.mockReturnValue([{ pathname: "/library", params: {} }])
    isMobile.mockReturnValue(false)
    renderProvider("/library")
    expect(captureEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ viewMode: "desktop" })
    )
  })

  it("reports no page_view for a signed-out visitor browsing anonymously-allowed routes", () => {
    isAuthenticated.mockReturnValue(false)
    useCurrentUserMock.mockReturnValue({ state: { status: "idle" } })
    matches.mockReturnValue([{ pathname: "/library", params: {} }])

    renderProvider("/library")

    expect(captureEvent).not.toHaveBeenCalled()
    expect(clearIdentity).toHaveBeenCalledTimes(1)
  })

  it("reports no page_view for a route change that happens while signed out", () => {
    isAuthenticated.mockReturnValue(false)
    useCurrentUserMock.mockReturnValue({ state: { status: "idle" } })
    matches.mockReturnValue([{ pathname: "/home", params: {} }])
    const { rerender } = renderProvider("/home")

    matches.mockReturnValue([{ pathname: "/library", params: {} }])
    rerender(
      <PostHogProvider routeGroup="/library">
        <div>content</div>
      </PostHogProvider>
    )

    expect(captureEvent).not.toHaveBeenCalled()
  })

  it("does not backfill a page_view for the route active at the moment of sign-in", () => {
    isAuthenticated.mockReturnValue(false)
    useCurrentUserMock.mockReturnValue({ state: { status: "idle" } })
    matches.mockReturnValue([{ pathname: "/library", params: {} }])
    const { rerender } = renderProvider("/library")
    expect(captureEvent).not.toHaveBeenCalled()

    // Sign in while still on the same route - the route pattern doesn't change.
    isAuthenticated.mockReturnValue(true)
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-1"),
    })
    rerender(
      <PostHogProvider routeGroup="/library">
        <div>content</div>
      </PostHogProvider>
    )
    expect(captureEvent).not.toHaveBeenCalled()

    // A subsequent, real navigation is reported normally.
    matches.mockReturnValue([{ pathname: "/plan", params: {} }])
    rerender(
      <PostHogProvider routeGroup="/plan">
        <div>content</div>
      </PostHogProvider>
    )
    expect(captureEvent).toHaveBeenCalledTimes(1)
  })
})

describe("PostHogProvider with the SDK loading on identification", () => {
  it("reports the current route's page_view once, when the SDK becomes ready", () => {
    isReady.mockReturnValue(false)
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-1"),
    })
    matches.mockReturnValue([{ pathname: "/home", params: {} }])
    const { rerender } = renderProvider("/home")
    expect(captureEvent).not.toHaveBeenCalled()

    isReady.mockReturnValue(true)
    rerender(
      <PostHogProvider routeGroup="/home">
        <div>content</div>
      </PostHogProvider>
    )
    rerender(
      <PostHogProvider routeGroup="/home">
        <div>content</div>
      </PostHogProvider>
    )

    expect(captureEvent).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ type: "page_view", routePattern: "/home" })
    )
  })
})

describe("PostHogProvider error reporting", () => {
  it("reports nothing for an unidentified user", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    useCurrentUserMock.mockReturnValue({ state: { status: "idle" } })
    renderProvider()

    reportError(new Error("boom"))

    expect(captureEvent).not.toHaveBeenCalled()
  })

  it("reports one client_error with no query string for an identified user", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    useCurrentUserMock.mockReturnValue({
      state: successState("analytics-id-1"),
    })
    renderProvider("/plan")
    const error = new Error(
      "Failed to fetch https://api.example.test/api/v1/goals?token=secret"
    )
    error.stack = "Error: at https://app.example.test/assets/main.js?v=1:2:3"

    reportError(error, "sync")

    expect(captureEvent).toHaveBeenCalledExactlyOnceWith({
      type: "client_error",
      name: "Error",
      message: "Failed to fetch https://api.example.test/api/v1/goals",
      stack: "Error: at https://app.example.test/assets/main.js:2:3",
      context: "sync",
      routeGroup: "/plan",
    })
  })

  describe("sign-in steps recorded on the device", () => {
    const entry = {
      step: "quiet_renewal_returned",
      outcome: "no_session",
      errorCode: "login_required:AADSTS50058",
      at: Date.now() - 60_000,
      load: "load-1",
    }

    afterEach(() => {
      localStorage.clear()
    })

    it("are reported once the user is identified, dated when they happened", () => {
      localStorage.setItem("tp.auth.journal", JSON.stringify([entry]))
      useCurrentUserMock.mockReturnValue({ state: successState("analytics-1") })

      renderProvider()

      expect(captureEvent).toHaveBeenCalledWith({
        type: "auth_step",
        step: "quiet_renewal_returned",
        occurredAt: entry.at,
        pageLoad: "load-1",
        outcome: "no_session",
        errorCode: "login_required:AADSTS50058",
        from: null,
        reason: null,
        trigger: null,
        method: null,
        freshLogin: null,
        via: null,
        navigationType: null,
        recordedAppVersion: null,
      })
      expect(localStorage.getItem("tp.auth.journal")).toBeNull()
    })

    it("stay on the device while nobody is identified", () => {
      localStorage.setItem("tp.auth.journal", JSON.stringify([entry]))
      isAuthenticated.mockReturnValue(false)

      renderProvider()

      expect(captureEvent).not.toHaveBeenCalled()
      expect(localStorage.getItem("tp.auth.journal")).not.toBeNull()
    })
  })
})
