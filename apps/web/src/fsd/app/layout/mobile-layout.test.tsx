import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { lazy } from "react"
import {
  createBrowserRouter,
  Link,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
} from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { TooltipProvider } from "@workspace/ui/components/tooltip"

// The list loads lazily in the app; tests render it directly so they can query it synchronously.
vi.mock("./navigation-palette-lazy", async () => ({
  LazyNavigationPalette: (await import("./navigation-palette"))
    .NavigationPalette,
  preloadNavigationPalette: () => {},
}))

// The catalog-backed entity index reads IndexedDB through React Query; these tests give it directly.
const entityIndex = vi.hoisted(() => ({
  entities: [] as import("./entity-search").SearchEntity[],
}))
vi.mock("./use-entity-search-index", () => ({
  useEntitySearchIndex: () => entityIndex.entities,
}))

const analytics = vi.hoisted(() => ({ captureEvent: vi.fn() }))
vi.mock("@/shared/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/analytics")>()),
  useAnalyticsActions: () => ({
    captureEvent: analytics.captureEvent,
    clearIdentity: () => {},
    identifyUser: () => {},
    isReady: true,
  }),
}))

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) =>
      key === "myGame.tabs.campaign-events" ? "Campaign Events" : key,
  }),
}))

const loginRedirect = vi.fn().mockResolvedValue(undefined)

vi.mock("@azure/msal-react", () => ({
  useMsal: () => ({
    instance: { loginRedirect: (...args: unknown[]) => loginRedirect(...args) },
  }),
  useIsAuthenticated: () => false,
}))

const silentSignInStatus = vi.fn(() => "idle")

vi.mock("@/shared/auth", () => ({
  useSignInRedirect: () => ({
    signIn: () => void loginRedirect({ scopes: ["api"] }),
    signUp: () => void loginRedirect({ scopes: ["api"], prompt: "create" }),
    disabled: false,
    checkingSignIn: silentSignInStatus() === "checking",
  }),
}))

// Mirrors desktop-layout.test.tsx's reasoning: nav-items.ts reads `isUiKitEnabled` from the real
// `@/shared/config` module, which also calls `initReactI18next` at import time.
vi.mock("@/shared/config", () => ({
  isTacticusLinkEnabled: false,
  appEnvironment: "production",
  isUiKitEnabled: true,
}))

vi.mock("../providers/auth-control", () => ({ AuthControl: () => null }))
// The card's own rows are covered by the account-menu tests; here only the header's wiring matters.
vi.mock("@/widgets/account-menu", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/widgets/account-menu")>()),
  GuestPreferencesCard: ({ onChangelog }: { onChangelog: () => void }) => (
    <button data-testid="auth-changelog" onClick={onChangelog} type="button" />
  ),
}))
const openUserJot = vi.hoisted(() => vi.fn())
const openChangelog = vi.hoisted(() => vi.fn())
vi.mock("../providers/userjot-provider", () => ({
  useUserJot: () => ({
    open: openUserJot,
    openChangelog,
    status: "ready",
    unreadCount: 0,
  }),
}))
vi.mock("@/widgets/account-menu/ui/theme-switcher", () => ({
  ThemeSwitcher: () => null,
}))
const { startTour, tour } = vi.hoisted(() => ({
  startTour: vi.fn(),
  tour: { running: false },
}))
vi.mock("@/shared/tour", async () => {
  const { useState } = await vi.importActual<typeof import("react")>("react")
  return {
    TourButton: () => null,
    PageTourButton: () => null,
    useTour: () => ({ isRunning: tour.running, startTour }),
    useTourControlledPopoverOpen: () => useState(false),
  }
})

const { usePlayerDataSyncStatusMock } = vi.hoisted(() => ({
  usePlayerDataSyncStatusMock: vi.fn(() => ({
    status: "idle",
    isSyncing: false,
    statusText: "Up to date",
    syncDisabled: false,
    cooldownMinutes: null,
    syncNow: vi.fn(),
  })),
}))

vi.mock("@/features/player-data-sync", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/player-data-sync")>()),
  usePlayerDataSyncStatus: () => usePlayerDataSyncStatusMock(),
}))

import { MobileShell } from "./mobile-layout"
import type { NavItem } from "./nav-items"
import { filterVisibleNavItems, navItems } from "./nav-items"
import type {
  QuickAction,
  QuickActionsController,
  QuickSelection,
} from "./quick-actions"
import { hasNode, requestNavigationSearch, storageKeys } from "@/shared/lib"

const noQuickActions = { actions: [], select: () => false, flush: () => {} }

function renderShell(
  isAuthenticated = false,
  initialEntry = "/",
  activeSection?: NavItem,
  quickActions: QuickActionsController = noQuickActions
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <MobileShell
        activeSection={activeSection}
        isAuthenticated={isAuthenticated}
        navItems={navItems}
        visibleItems={navItems}
        pageTitle="Home"
        quickActions={quickActions}
      />
    </MemoryRouter>,
    { wrapper: TooltipProvider }
  )
}

describe("MobileHeader", () => {
  beforeEach(() => {
    silentSignInStatus.mockReturnValue("idle")
    loginRedirect.mockClear().mockResolvedValue(undefined)
  })

  it("shows a 'checking' label on the sign-in button while a silent restore is in progress, and still signs in manually on click", async () => {
    silentSignInStatus.mockReturnValue("checking")
    renderShell()

    const signIn = screen.getByRole("button", { name: "auth.checkingSignIn" })

    fireEvent.click(signIn)

    await vi.waitFor(() => {
      expect(loginRedirect).toHaveBeenCalledTimes(1)
    })
  })

  it("opens the Changelog and closes guest settings from the Changelog row", () => {
    openUserJot.mockClear()
    openChangelog.mockClear()
    renderShell()

    fireEvent.click(screen.getByTestId("mobile-guest-settings"))
    fireEvent.click(screen.getByTestId("auth-changelog"))

    expect(openChangelog).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId("auth-changelog")).not.toBeInTheDocument()
  })

  it("links the logo to Home only when signed in", () => {
    renderShell(true, "/plan")
    expect(screen.getByTestId("app-logo-home-link")).toHaveAttribute(
      "href",
      "/home"
    )
  })

  it("leaves the logo inert when signed out", () => {
    renderShell()
    expect(screen.queryByTestId("app-logo-home-link")).not.toBeInTheDocument()
    expect(screen.getByTestId("app-header-logo")).toBeInTheDocument()
  })

  it("names Home by its logo, keeping the h1 for screen readers, with Feedback and What's new", () => {
    const home = navItems.find((item) => item.path === "/home")!
    renderShell(true, "/home", home)

    const header = within(screen.getByTestId("mobile-header"))
    expect(header.getByRole("heading", { level: 1, name: "Home" })).toHaveClass(
      "sr-only"
    )
    expect(header.getByTestId("app-header-logo")).toBeInTheDocument()
    expect(header.getByTestId("app-environment-badge")).toBeInTheDocument()

    fireEvent.click(header.getByRole("button", { name: "feedback.button" }))
    fireEvent.click(header.getByRole("button", { name: "feedback.changelog" }))
    expect(openUserJot).toHaveBeenCalled()
    expect(openChangelog).toHaveBeenCalled()
  })

  it("shrinks the header to its compact row once the page scrolls, and grows it back at the top", () => {
    renderShell(true)
    const header = screen.getByTestId("mobile-header")
    expect(header).not.toHaveAttribute("data-scrolled")

    act(() => {
      window.scrollY = 200
      window.dispatchEvent(new Event("scroll"))
    })
    expect(header).toHaveAttribute("data-scrolled")

    act(() => {
      window.scrollY = 0
      window.dispatchEvent(new Event("scroll"))
    })
    expect(header).not.toHaveAttribute("data-scrolled")
  })

  it("renders no tab row when the active section has no children", () => {
    renderShell()

    expect(screen.queryByTestId("section-tabs")).not.toBeInTheDocument()
  })

  it("renders the active section's child pages as a tab row in the header", () => {
    const lookup = navItems.find((item) => item.path === "/library")!
    renderShell(true, "/library/machines-of-war", lookup)

    expect(screen.getByTestId("section-tabs")).toBeInTheDocument()
    expect(
      screen.getByTestId("section-tab-library-machines-of-war")
    ).toHaveAttribute("data-state", "active")
  })
})

describe("MobileBottomNav actions", () => {
  const pillLabels = () =>
    within(screen.getByTestId("primary-nav"))
      .getAllByTestId("mobile-nav-label")
      .map((label) => label.textContent)

  it("bars Home, Plan, Dailies and LE on a pill with More beside it, and floats Sync above", () => {
    renderShell(true)

    expect(pillLabels()).toEqual([
      "nav.home",
      "nav.goals",
      "nav.barDailies",
      "nav.barLegendaryEvents",
      "nav.barMore",
    ])
    const nav = screen.getByTestId("primary-nav")
    expect(within(nav).getByTestId("mobile-menu-trigger")).toBeInTheDocument()
    const sync = screen.getByTestId("mobile-sync-button")
    expect(sync.tagName).toBe("BUTTON")
    expect(nav).not.toContainElement(sync)
    expect(
      screen.queryByTestId("mobile-create-goal-button")
    ).not.toBeInTheDocument()
  })

  it("marks More on a Menu page off the bar, and not on a page outside the Menu", () => {
    const { unmount } = renderShell(true, "/library/characters")
    expect(screen.getByTestId("mobile-menu-trigger")).toHaveClass(
      "text-primary"
    )
    unmount()

    renderShell(true, "/no-such-page")
    expect(screen.getByTestId("mobile-menu-trigger")).not.toHaveClass(
      "text-primary"
    )
  })

  it("gives a guest the same bar, with Sign up floating where Sync is", () => {
    renderShell()

    expect(pillLabels()).toEqual([
      "nav.home",
      "nav.goals",
      "nav.barDailies",
      "nav.barLegendaryEvents",
      "nav.barMore",
    ])
    expect(screen.queryByTestId("mobile-sync-button")).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId("mobile-sign-up-button"))
    expect(loginRedirect).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: "create" })
    )
  })

  // A long label (a large font scale, a long locale) truncates instead of moving its icon.
  it("keeps every bar label on one line under an icon row of one height", () => {
    renderShell(true)

    const nav = within(screen.getByTestId("primary-nav"))
    const slots = [...nav.getAllByRole("link"), ...nav.getAllByRole("button")]
    expect(slots).toHaveLength(5)
    for (const slot of slots) {
      expect(slot).toHaveClass("min-w-0")
      expect(within(slot).getByTestId("mobile-nav-label")).toHaveClass(
        "truncate",
        "max-w-full"
      )
    }
    for (const row of nav.getAllByTestId("mobile-nav-icon")) {
      expect(row).toHaveClass("h-6")
    }
  })

  it("opens the Menu with its search focused when Home's search field asks", async () => {
    renderShell(true, "/home")

    act(() => requestNavigationSearch())

    expect(await screen.findByTestId("mobile-menu")).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByLabelText("nav.search")).toHaveFocus()
    )
  })

  it("opens a searchable navigation drawer and filters destinations", () => {
    renderShell(true)

    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    expect(screen.getByTestId("mobile-menu")).toBeVisible()

    fireEvent.change(screen.getByLabelText("nav.search"), {
      target: { value: "uiKit" },
    })

    const drawer = within(screen.getByTestId("mobile-menu"))
    expect(drawer.getByText("nav.uiKit")).toBeVisible()
    expect(drawer.queryByText("nav.home")).not.toBeInTheDocument()
  })

  it("shows nested destinations and finds them by their localized label", () => {
    renderShell(true)

    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    const drawer = within(screen.getByTestId("mobile-menu"))

    expect(
      drawer.getByText("library:collections.characters.label")
    ).toBeVisible()
    expect(drawer.getByText("goals.tabs.projects")).toBeVisible()
    expect(drawer.getByText("Campaign Events")).toBeVisible()
    expect(drawer.getByText("guild.tabs.members")).toBeVisible()
    // Dailies is `mobilePlacement: "primary"` (also a direct bottom-bar link) but, now that it has
    // children too, still gets the same nested-in-drawer treatment as every other section.
    expect(drawer.getByText("dailies:tabs.raids")).toBeVisible()
    expect(drawer.getByText("dailies:tabs.guild-raids")).toBeVisible()

    fireEvent.change(screen.getByLabelText("nav.search"), {
      target: { value: "events" },
    })

    // Ranked results are flat: the child stands alone, its section named as a breadcrumb.
    expect(drawer.queryByText("nav.myGame")).not.toBeInTheDocument()
    expect(drawer.getByText("Campaign Events")).toBeVisible()
    expect(drawer.getByText("· nav.myGame")).toBeVisible()
    expect(drawer.queryByText("myGame.tabs.campaigns")).not.toBeInTheDocument()
    expect(drawer.queryByText("library:section.label")).not.toBeInTheDocument()
    // Clicking the filtered result links directly to that child page's own route.
    expect(drawer.getByText("Campaign Events").closest("a")).toHaveAttribute(
      "href",
      "/my-game/campaign-events"
    )
  })

  it("lists Legendary Events and its All events child, with descriptions, in the drawer only", () => {
    renderShell(true)

    const bar = screen.getByTestId("primary-nav")
    expect(
      within(bar).queryByText("nav.legendaryEvents")
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    const drawer = within(screen.getByTestId("mobile-menu"))

    expect(drawer.getByText("nav.legendaryEvents")).toBeVisible()
    expect(drawer.getByText("nav.legendaryEventsDescription")).toBeVisible()
    expect(drawer.getByText("legendaryEvents.tabs.allEvents")).toBeVisible()
    expect(
      drawer.getByText("legendaryEvents.tabs.allEventsDescription")
    ).toBeVisible()
    expect(
      drawer.getByText("legendaryEvents.tabs.allEvents").closest("a")
    ).toHaveAttribute("href", "/legendary-events")
  })

  it("shows each item's description beneath its label, for top-level and child items", () => {
    renderShell(true)

    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    const drawer = within(screen.getByTestId("mobile-menu"))

    expect(drawer.getByText("library:section.description")).toBeVisible()
    expect(
      drawer.getByText("library:collections.characters.description")
    ).toBeVisible()
  })

  it("finds an item by a query that only matches its description", () => {
    renderShell(true)

    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    const drawer = within(screen.getByTestId("mobile-menu"))

    fireEvent.change(screen.getByLabelText("nav.search"), {
      target: { value: "library:collections.npcs.description" },
    })

    expect(drawer.queryByText("library:section.label")).not.toBeInTheDocument()
    expect(drawer.getByText("library:collections.npcs.label")).toBeVisible()
    expect(
      drawer.queryByText("library:collections.characters.label")
    ).not.toBeInTheDocument()
  })

  it("marks only the exact nested destination as the current page", () => {
    renderShell(true, "/my-game/campaign-events")

    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    const drawer = within(screen.getByTestId("mobile-menu"))

    expect(drawer.getByText("Campaign Events").closest("a")).toHaveAttribute(
      "aria-current",
      "page"
    )
    expect(drawer.getByText("nav.myGame").closest("a")).not.toHaveAttribute(
      "aria-current"
    )
  })

  it("lists only Collection under My Game for an anonymous user, in the drawer and tab row", () => {
    const visible = filterVisibleNavItems(navItems, false)
    const myGame = visible.find((item) => item.path === "/my-game")
    render(
      <MemoryRouter initialEntries={["/my-game/collection"]}>
        <MobileShell
          activeSection={myGame}
          isAuthenticated={false}
          navItems={navItems}
          visibleItems={visible}
          pageTitle="Collection"
          quickActions={noQuickActions}
        />
      </MemoryRouter>,
      { wrapper: TooltipProvider }
    )

    const tabs = within(screen.getByTestId("section-tabs"))
    expect(tabs.getByText("myGame.tabs.collection")).toBeVisible()
    expect(tabs.queryByText("myGame.tabs.onslaught")).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    const drawer = within(screen.getByTestId("mobile-menu"))
    expect(drawer.getByText("nav.myGame")).toBeVisible()
    expect(
      drawer.getAllByText("myGame.tabs.collection").length
    ).toBeGreaterThan(0)
    expect(drawer.queryByText("myGame.tabs.onslaught")).not.toBeInTheDocument()
    expect(drawer.queryByText("Campaign Events")).not.toBeInTheDocument()
  })

  it("triggers a sync on click when idle, and is not disabled", () => {
    const syncNow = vi.fn()
    usePlayerDataSyncStatusMock.mockReturnValue({
      status: "idle",
      isSyncing: false,
      statusText: "Up to date",
      syncDisabled: false,
      cooldownMinutes: null,
      syncNow,
    })
    renderShell(true)

    const syncButton = screen.getByTestId("mobile-sync-button")
    expect(syncButton).not.toBeDisabled()

    fireEvent.click(syncButton)

    expect(syncNow).toHaveBeenCalledTimes(1)
  })

  it("shows a spinner and disables the sync button while a sync is in progress", () => {
    usePlayerDataSyncStatusMock.mockReturnValue({
      status: "syncing",
      isSyncing: true,
      statusText: "SyncingР Р†Р вЂљР’В¦",
      syncDisabled: true,
      cooldownMinutes: null,
      syncNow: vi.fn(),
    })
    renderShell(true)

    const syncButton = screen.getByTestId("mobile-sync-button")
    expect(syncButton).toBeDisabled()
    expect(
      syncButton.querySelector('[data-slot="spinner"]')
    ).toBeInTheDocument()
  })

  it("disables the sync button and shows the minutes left while rate limited", () => {
    usePlayerDataSyncStatusMock.mockReturnValue({
      status: "ready",
      isSyncing: false,
      statusText: "Sync limit reached. Try again in 12 minutes.",
      syncDisabled: true,
      cooldownMinutes: 12,
      syncNow: vi.fn(),
    } as unknown as ReturnType<typeof usePlayerDataSyncStatusMock>)
    renderShell(true)

    const syncButton = screen.getByTestId("mobile-sync-button")
    expect(syncButton).toBeDisabled()
    expect(syncButton).toHaveTextContent("nav.syncCooldown")
  })

  it("fills the sync button with the elapsed share of the auto-sync interval and names the next sync", () => {
    usePlayerDataSyncStatusMock.mockReturnValue({
      status: "ready",
      isSyncing: false,
      statusText: "Last synced 15 minutes ago",
      autoSyncProgress: { fraction: 0.25, nextSyncAt: 0 },
      nextAutoSyncText: "Next auto sync in 45 minutes",
      syncDisabled: false,
      cooldownMinutes: null,
      syncNow: vi.fn(),
    } as unknown as ReturnType<typeof usePlayerDataSyncStatusMock>)
    renderShell(true)

    expect(screen.getByTestId("mobile-sync-button")).toHaveAccessibleName(
      "nav.syncWithTacticus — Last synced 15 minutes ago · Next auto sync in 45 minutes"
    )
    expect(screen.getByTestId("auto-sync-fill")).toHaveAttribute(
      "data-progress",
      "25"
    )
  })

  it("shows no auto-sync fill when there is no countdown (never synced, syncing or failed)", () => {
    usePlayerDataSyncStatusMock.mockReturnValue({
      status: "idle",
      isSyncing: false,
      statusText: "Never synced",
      syncDisabled: false,
      cooldownMinutes: null,
      syncNow: vi.fn(),
    })
    renderShell(true)

    expect(screen.queryByTestId("auto-sync-fill")).not.toBeInTheDocument()
    expect(screen.getByTestId("mobile-sync-button")).toHaveAccessibleName(
      "nav.syncWithTacticus — Never synced"
    )
  })
})

describe("MobileBottomNav quick actions in Menu search", () => {
  const createGoalAction: QuickAction = {
    id: "createGoal",
    icon: (() => null) as unknown as QuickAction["icon"],
    label: "Create Goal",
    description: "Open the new goal form",
    keywords: [],
  }
  const syncAction: QuickAction = {
    ...createGoalAction,
    id: "sync",
    label: "Sync with Tacticus",
    keywords: ["api"],
    disabledReason: "Syncing 1/2",
  }
  const controller = (actions: QuickAction[]) => ({
    actions,
    select: vi.fn((id: QuickSelection) => {
      const found = actions.find((action) => action.id === id)
      return !!found && !hasNode(found.disabledReason)
    }),
    flush: vi.fn(),
  })

  it("shows the quick actions as chips above Pages at rest, and as rows while searching", () => {
    renderShell(
      true,
      "/",
      undefined,
      controller([
        createGoalAction,
        {
          ...createGoalAction,
          id: "signOut",
          label: "Sign out",
          searchOnly: true,
        },
      ])
    )
    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    const drawer = within(screen.getByTestId("mobile-menu"))

    const chips = drawer.getByRole("group", {
      name: "nav.quickActions.heading",
    })
    expect(
      within(chips)
        .getAllByRole("button")
        .map((chip) => chip.textContent)
    ).toEqual(["Create Goal"])
    expect(drawer.queryByTestId("quick-actions")).not.toBeInTheDocument()
    expect(drawer.getByRole("option", { name: /^nav\.home/ })).toHaveAttribute(
      "href",
      "/home"
    )

    fireEvent.change(screen.getByLabelText("nav.search"), {
      target: { value: "sign out" },
    })
    expect(drawer.queryByTestId("quick-action-chips")).not.toBeInTheDocument()
    expect(drawer.getByRole("option", { name: /Sign out/ })).toBeVisible()
  })

  it("reports the Menu's opening and a chip pick by its place in the chip row", () => {
    analytics.captureEvent.mockClear()
    renderShell(true, "/", undefined, controller([createGoalAction]))
    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))

    const chip = screen.getByTestId("quick-action-createGoal")
    fireEvent.pointerDown(chip)
    fireEvent.click(chip)

    expect(analytics.captureEvent.mock.calls).toEqual([
      [{ type: "mobile_nav_tapped", target: "menu", navVersion: "v3" }],
      [
        {
          type: "navigation_search_opened",
          source: "mobileMenu",
          viewMode: "mobile",
        },
      ],
      [
        {
          type: "navigation_search_item_selected",
          itemKind: "action",
          target: "createGoal",
          group: "chips",
          position: 1,
          queryLength: 0,
          method: "pointer",
          viewMode: "mobile",
        },
      ],
    ])
  })

  it("reports closing the Menu without a pick", async () => {
    analytics.captureEvent.mockClear()
    renderShell(true, "/", undefined, controller([createGoalAction]))
    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    fireEvent.change(screen.getByLabelText("nav.search"), {
      target: { value: "raids" },
    })

    fireEvent.click(
      within(screen.getByTestId("mobile-menu")).getByRole("button", {
        name: "common.close",
      })
    )

    await waitFor(() =>
      expect(analytics.captureEvent).toHaveBeenLastCalledWith({
        type: "navigation_search_dismissed",
        queryLength: 5,
        resultCount: expect.any(Number) as number,
        viewMode: "mobile",
      })
    )
  })

  it("titles the drawer Menu on one line and closes it from the header's X", () => {
    renderShell(true, "/", undefined, controller([createGoalAction]))
    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    const drawer = within(screen.getByTestId("mobile-menu"))

    expect(drawer.getByRole("heading", { name: "nav.menu" })).toBeVisible()
    expect(
      drawer.getAllByRole("button", { name: "common.close" })
    ).toHaveLength(1)
    fireEvent.click(drawer.getByRole("button", { name: "common.close" }))
    expect(screen.getByTestId("mobile-menu-trigger")).toHaveAttribute(
      "data-state",
      "closed"
    )
  })

  it("lists the recent pages first, without the page you are on", () => {
    localStorage.setItem(
      storageKeys.userNavRecentPages,
      JSON.stringify(["/library/machines-of-war", "/home", "/dailies/raids"])
    )
    try {
      renderShell(true, "/home", undefined, controller([createGoalAction]))
      fireEvent.click(screen.getByTestId("mobile-menu-trigger"))

      const recent = within(screen.getByTestId("recent-pages"))
      expect(
        recent.getAllByRole("option").map((row) => row.getAttribute("href"))
      ).toEqual(["/library/machines-of-war", "/dailies/raids"])
      expect(recent.getAllByRole("option")[1]).toHaveTextContent(
        "· nav.dailies"
      )
    } finally {
      localStorage.removeItem(storageKeys.userNavRecentPages)
    }
  })

  it("selects an action, closes the drawer, and resets the query", () => {
    const quickActions = controller([createGoalAction])
    renderShell(true, "/", undefined, quickActions)
    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    fireEvent.change(screen.getByLabelText("nav.search"), {
      target: { value: "goal" },
    })

    fireEvent.click(screen.getByRole("option", { name: /Create Goal/ }))

    expect(quickActions.select).toHaveBeenCalledWith("createGoal")
    expect(screen.getByTestId("mobile-menu-trigger")).toHaveAttribute(
      "data-state",
      "closed"
    )
    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    expect(screen.getByLabelText("nav.search")).toHaveValue("")
  })

  it("ignores Enter in an empty field, where no row is highlighted, and opens the top hit once searching", () => {
    const quickActions = controller([createGoalAction])
    renderShell(true, "/", undefined, quickActions)
    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    const field = screen.getByLabelText("nav.search")

    fireEvent.keyDown(field, { key: "Enter" })
    expect(quickActions.select).not.toHaveBeenCalled()
    expect(screen.getByTestId("mobile-menu")).toBeVisible()

    fireEvent.change(field, { target: { value: "create" } })
    fireEvent.keyDown(field, { key: "Enter" })
    expect(quickActions.select).toHaveBeenCalledWith("createGoal")
  })

  it("dispatches the selected action once after the drawer closes and never on a later close", () => {
    vi.useFakeTimers()
    try {
      const quickActions = controller([createGoalAction])
      renderShell(true, "/", undefined, quickActions)
      fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
      fireEvent.click(screen.getByRole("button", { name: "Create Goal" }))
      expect(quickActions.flush).not.toHaveBeenCalled()

      act(() => void vi.advanceTimersByTime(600))
      expect(quickActions.flush).toHaveBeenCalledTimes(1)

      fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
      fireEvent.keyDown(screen.getByTestId("mobile-menu"), { key: "Escape" })
      act(() => void vi.advanceTimersByTime(1000))
      expect(quickActions.flush).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it("keeps a disabled action visible with its reason and does not close the drawer", () => {
    const quickActions = controller([syncAction])
    renderShell(true, "/", undefined, quickActions)
    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))

    const chip = screen.getByRole("button", {
      name: /^Sync with Tacticus: ?Syncing 1\/2$/,
    })
    expect(chip).toBeDisabled()
    fireEvent.click(chip)
    fireEvent.change(screen.getByLabelText("nav.search"), {
      target: { value: "sync" },
    })
    const row = screen.getByRole("option", { name: /Sync with Tacticus/ })
    expect(row).toHaveAttribute("aria-disabled", "true")
    expect(row).toHaveTextContent("Syncing 1/2")
    fireEvent.click(row)
    expect(quickActions.select).not.toHaveBeenCalled()
    expect(screen.getByTestId("mobile-menu")).toBeVisible()
  })

  it("shows no-results only when neither group matches", () => {
    renderShell(true, "/", undefined, controller([createGoalAction]))
    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))
    const drawer = within(screen.getByTestId("mobile-menu"))

    fireEvent.change(screen.getByLabelText("nav.search"), {
      target: { value: "new goal form" },
    })
    expect(drawer.getByRole("option", { name: /Create Goal/ })).toBeVisible()
    expect(drawer.queryByText("nav.noResults")).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("nav.search"), {
      target: { value: "zzzz-nothing" },
    })
    expect(drawer.getByText("nav.noResults")).toBeVisible()
  })
})

function StubPage() {
  return (
    <>
      <p>Page body</p>
      <Link to="?filter=on">Filter</Link>
      <Link to="/next">Next page</Link>
    </>
  )
}

const NeverLoads = lazy(() => new Promise<never>(() => {}))

function renderMobileRoutes(initialEntry = "/home") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          element={
            <MobileShell
              activeSection={undefined}
              isAuthenticated={false}
              navItems={navItems}
              visibleItems={navItems}
              pageTitle="Home"
              quickActions={noQuickActions}
            />
          }
        >
          <Route element={<NeverLoads />} path="/pending" />
          <Route element={<StubPage />} path="*" />
        </Route>
      </Routes>
    </MemoryRouter>,
    { wrapper: TooltipProvider }
  )
}

describe("MobileShell landmarks and focus", () => {
  beforeEach(() => {
    tour.running = false
  })

  it("renders the page inside one main landmark with the navigation outside it", () => {
    renderMobileRoutes()

    const main = screen.getByRole("main")
    expect(main).toContainElement(screen.getByText("Page body"))
    expect(main).not.toContainElement(screen.getByTestId("primary-nav"))
    expect(main).not.toContainElement(screen.getByRole("heading", { level: 1 }))
  })

  it("makes the skip link the first tab stop and moves focus into main", async () => {
    const user = userEvent.setup()
    renderMobileRoutes()

    await user.tab()
    expect(
      screen.getByRole("link", { name: "nav.skipToContent" })
    ).toHaveFocus()
    await user.keyboard("{Enter}")
    expect(screen.getByRole("main")).toHaveFocus()
  })

  it("focuses the page h1 after navigation, but not on load or a query-only change", async () => {
    const user = userEvent.setup()
    renderMobileRoutes()
    expect(document.body).toHaveFocus()

    const filter = screen.getByRole("link", { name: "Filter" })
    await user.click(filter)
    expect(filter).toHaveFocus()

    await user.click(screen.getByRole("link", { name: "Next page" }))
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus()
  })

  it("focuses the page h1, not the Menu trigger, after navigating from the drawer", async () => {
    const user = userEvent.setup()
    renderMobileRoutes()

    await user.click(screen.getByTestId("mobile-menu-trigger"))
    const menu = await screen.findByTestId("mobile-menu")
    await user.click(
      within(menu).getAllByRole("option", { name: /nav\.goals/ })[0]!
    )

    await waitFor(() =>
      expect(screen.queryByTestId("mobile-menu")).not.toBeInTheDocument()
    )
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus()
  })

  it("leaves focus alone while the tour is running", async () => {
    tour.running = true
    const user = userEvent.setup()
    renderMobileRoutes()

    const next = screen.getByRole("link", { name: "Next page" })
    await user.click(next)
    expect(next).toHaveFocus()
  })

  it("announces the lazy page fallback as a localized status", () => {
    renderMobileRoutes("/pending")

    expect(
      screen.getByRole("status", { name: "common.loading" })
    ).toBeInTheDocument()
  })
})

describe("Phone navigation taps (spec: product-analytics)", () => {
  beforeEach(() => {
    analytics.captureEvent.mockClear()
  })

  it("reports a bottom bar section tap as navigation v3", () => {
    renderShell(true)

    fireEvent.click(screen.getByTestId("mobile-nav-dailies"))

    expect(analytics.captureEvent).toHaveBeenCalledWith({
      type: "mobile_nav_tapped",
      target: "dailies",
      navVersion: "v3",
    })
  })

  it("reports Sync, More and the header's Feedback and What's new taps", () => {
    const home = navItems.find((item) => item.path === "/home")!
    renderShell(true, "/home", home)

    fireEvent.click(screen.getByTestId("mobile-sync-button"))
    fireEvent.click(screen.getByRole("button", { name: "feedback.button" }))
    fireEvent.click(screen.getByRole("button", { name: "feedback.changelog" }))
    fireEvent.click(screen.getByTestId("mobile-menu-trigger"))

    expect(
      analytics.captureEvent.mock.calls
        .map(([event]) => event as { type: string; target?: string })
        .filter((event) => event.type === "mobile_nav_tapped")
        .map((event) => event.target)
    ).toEqual(["sync", "feedback", "whatsNew", "menu"])
  })
})

function renderV2(
  isAuthenticated: boolean,
  initialEntry: string,
  sectionPath: string | undefined,
  pageTitle: string
) {
  const section = navItems.find((item) => item.path === sectionPath)
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          element={
            <MobileShell
              activeSection={section}
              isAuthenticated={isAuthenticated}
              navItems={navItems}
              pageTitle={pageTitle}
              quickActions={noQuickActions}
              sectionTitle={section ? `${section.labelKey}` : undefined}
              visibleItems={filterVisibleNavItems(navItems, isAuthenticated)}
            />
          }
        >
          <Route element={<p>Page body</p>} path="*" />
        </Route>
      </Routes>
    </MemoryRouter>,
    { wrapper: TooltipProvider }
  )
}

describe("Phone header and page picker", () => {
  beforeEach(() => {
    analytics.captureEvent.mockClear()
  })

  it("opens the Menu from the bar's More button, never from the header", () => {
    renderV2(true, "/plan/goals", "/plan", "nav.goalsBoard")

    const header = screen.getByTestId("mobile-header")
    expect(within(header).queryByTestId("mobile-menu-trigger")).toBeNull()
    fireEvent.click(
      within(screen.getByTestId("primary-nav")).getByTestId(
        "mobile-menu-trigger"
      )
    )

    expect(screen.getByTestId("mobile-menu")).toBeInTheDocument()
  })

  it("shows Home's logo, title and badge, with no page picker", () => {
    renderV2(true, "/home", "/home", "Home")

    const header = screen.getByTestId("mobile-header")
    expect(within(header).getByTestId("app-header-logo")).toBeInTheDocument()
    expect(within(header).getByTestId("app-environment-badge")).toBeVisible()
    expect(
      within(header).getByRole("heading", { level: 1, name: "Home" })
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId("mobile-page-picker-trigger")
    ).not.toBeInTheDocument()
    expect(
      within(header).getByRole("button", { name: "feedback.changelog" })
    ).toBeVisible()
  })

  it("titles a section page with the section over the page name, without the logo or description", () => {
    renderV2(true, "/plan/goals", "/plan", "Goals")

    const header = screen.getByTestId("mobile-header")
    expect(
      within(header).getByTestId("mobile-header-section")
    ).toHaveTextContent("nav.goals")
    expect(
      within(header).getByRole("heading", { level: 1, name: "Goals" })
    ).toBeInTheDocument()
    expect(within(header).queryByTestId("app-header-logo")).toBeNull()
    // Feedback is on every page; What's new and the account stay on Home.
    expect(
      within(header).getByRole("button", { name: "feedback.button" })
    ).toBeVisible()
    expect(
      within(header).queryByRole("button", { name: "feedback.changelog" })
    ).toBeNull()
    // A page without its own tabs keeps the section tab row (CSS hides it on a page with tabs).
    expect(within(header).getByTestId("section-tabs")).toBeInTheDocument()
  })

  it("gives a guest the page picker too, with Sign in and settings", () => {
    renderV2(false, "/library", "/library", "Library")

    const header = within(screen.getByTestId("mobile-header"))
    expect(header.getByTestId("mobile-page-picker-trigger")).toBeInTheDocument()
    expect(header.getByRole("button", { name: "auth.signIn" })).toBeVisible()
    expect(header.getByTestId("mobile-guest-settings")).toBeVisible()
  })

  it("lists the section's pages in groups from the title, marks the current one and goes to another", async () => {
    const user = userEvent.setup()
    renderV2(true, "/guild/members", "/guild", "Members")

    await user.click(
      screen.getByRole("button", { name: "nav.sectionNavigation" })
    )
    const sheet = await screen.findByTestId("mobile-page-picker")
    expect(
      within(sheet).getByRole("heading", { name: "guild.groups.guild" })
    ).toBeInTheDocument()
    expect(
      within(sheet).getByRole("heading", { name: "guild.groups.guildRaid" })
    ).toBeInTheDocument()
    expect(
      within(sheet).getByTestId("page-picker-/guild/members")
    ).toHaveAttribute("aria-current", "page")
    expect(analytics.captureEvent).toHaveBeenCalledWith({
      type: "mobile_nav_tapped",
      target: "pagePicker",
      navVersion: "v3",
    })

    await user.click(within(sheet).getByTestId("page-picker-/guild/settings"))

    await waitFor(() =>
      expect(screen.queryByTestId("mobile-page-picker")).not.toBeInTheDocument()
    )
  })

  it("opens All events from LE while no event runs, and the running event while one does", () => {
    const { unmount } = renderV2(true, "/home", "/home", "Home")
    expect(screen.getByTestId("mobile-nav-legendary-events")).toHaveAttribute(
      "href",
      "/legendary-events"
    )
    unmount()

    const live = navItems.map((item) =>
      item.path === "/legendary-events"
        ? { ...item, liveEntryPath: "/legendary-events/astarLysander" }
        : item
    )
    render(
      <MemoryRouter initialEntries={["/home"]}>
        <MobileShell
          activeSection={undefined}
          isAuthenticated
          navItems={live}
          pageTitle="Home"
          quickActions={noQuickActions}
          visibleItems={filterVisibleNavItems(live, true)}
        />
      </MemoryRouter>,
      { wrapper: TooltipProvider }
    )
    expect(screen.getByTestId("mobile-nav-legendary-events")).toHaveAttribute(
      "href",
      "/legendary-events/astarLysander"
    )
  })

  it("reports the LE slot's tap", () => {
    renderV2(true, "/home", "/home", "Home")

    fireEvent.click(screen.getByTestId("mobile-nav-legendary-events"))

    expect(analytics.captureEvent).toHaveBeenCalledWith({
      type: "mobile_nav_tapped",
      target: "legendaryEvents",
      navVersion: "v3",
    })
  })
})

function tap(section: string) {
  fireEvent.click(screen.getByTestId(`mobile-nav-${section}`))
}

describe("Tapping the bottom bar's open section", () => {
  const scrollTo = vi.fn()
  const routers: { dispose: () => void }[] = []

  beforeEach(() => {
    analytics.captureEvent.mockClear()
    scrollTo.mockClear()
    vi.spyOn(window, "scrollTo").mockImplementation(scrollTo)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    for (const router of routers.splice(0)) router.dispose()
    window.history.replaceState(null, "", "/")
  })

  function renderBar(
    initialEntry: string,
    { items = navItems, scrollY = 0 } = {}
  ) {
    vi.stubGlobal("scrollY", scrollY)
    // A browser router: the tap reads the address bar, which is ahead of the page while one loads.
    window.history.replaceState(null, "", initialEntry)
    const router = createBrowserRouter([
      {
        path: "*",
        element: (
          <MobileShell
            activeSection={undefined}
            isAuthenticated
            navItems={items}
            pageTitle="Page"
            quickActions={noQuickActions}
            visibleItems={items}
          />
        ),
        children: [
          { path: "dailies", element: <NeverLoads /> },
          { path: "*", element: null },
        ],
      },
    ])
    render(<RouterProvider router={router} />, { wrapper: TooltipProvider })
    routers.push(router)
    const navigated = vi.fn()
    router.subscribe(navigated)
    return { router, navigated }
  }

  it("scrolls a scrolled page to the top and stays on it", () => {
    const { router, navigated } = renderBar("/plan/schedule", { scrollY: 900 })

    tap("plan")

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({
      top: 0,
      behavior: "smooth",
    })
    expect(router.state.location.pathname).toBe("/plan/schedule")
    expect(navigated).not.toHaveBeenCalled()
    expect(analytics.captureEvent).toHaveBeenCalledWith({
      type: "mobile_nav_tapped",
      target: "plan",
      navVersion: "v3",
    })
  })

  it("jumps instead of gliding when the player prefers reduced motion", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    renderBar("/home", { scrollY: 900 })

    tap("home")

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" })
  })

  it("opens the section's first page from the top of another page", async () => {
    const { router } = renderBar("/plan/schedule")

    tap("plan")

    await waitFor(() => expect(router.state.location.pathname).toBe("/plan"))
  })

  it.each([
    ["home", "/home"],
    ["plan", "/plan/goals"],
    ["dailies", "/dailies/raids"],
    ["legendary-events", "/legendary-events"],
  ])("does nothing at the top of %s's first page", (section, path) => {
    const { navigated } = renderBar(path)

    tap(section)

    expect(navigated).not.toHaveBeenCalled()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(analytics.captureEvent).toHaveBeenCalledOnce()
  })

  it("takes the running event's page as LE's first page while one is live", async () => {
    const items = navItems.map((item) =>
      item.path === "/legendary-events"
        ? { ...item, liveEntryPath: "/legendary-events/astarLysander" }
        : item
    )
    const { router, navigated } = renderBar("/legendary-events/astarLysander", {
      items,
    })

    tap("legendary-events")
    expect(navigated).not.toHaveBeenCalled()

    await act(() => router.navigate("/legendary-events/tier-list"))
    tap("legendary-events")
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        "/legendary-events/astarLysander"
      )
    )
  })

  it("opens another section however far the page is scrolled", async () => {
    const { router } = renderBar("/plan/schedule", { scrollY: 900 })

    tap("dailies")

    await waitFor(() => expect(router.state.location.pathname).toBe("/dailies"))
    expect(scrollTo).not.toHaveBeenCalledWith({ top: 0, behavior: "smooth" })
  })

  it("opens the plain first page from a filtered one", async () => {
    const { router } = renderBar("/plan/goals?project=p1")

    tap("plan")

    await waitFor(() => expect(router.state.location.pathname).toBe("/plan"))
    expect(router.state.location.search).toBe("")
  })

  it.each([0, 900])(
    "goes back to the open section while another one loads (scrolled %i)",
    async (scrollY) => {
      const { router } = renderBar("/plan/goals", { scrollY })

      tap("dailies")
      await waitFor(() =>
        expect(router.state.location.pathname).toBe("/dailies")
      )
      // Still Plan on screen: Dailies' code hasn't arrived.
      expect(screen.getByTestId("mobile-nav-plan")).toHaveClass("text-primary")
      tap("plan")

      await waitFor(() => expect(router.state.location.pathname).toBe("/plan"))
    }
  )
})
