import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { lazy, useState } from "react"
import type { ComponentProps } from "react"
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router"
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
    t: (key: string, options?: { section?: string }) =>
      options?.section ? `${key} ${options.section}` : key,
  }),
}))

// `./nav-items` reads `isUiKitEnabled` from the real module's barrel, which also re-exports the
// i18n setup calls `initReactI18next` at import time, which is incompatible with the plain
// `useTranslation` mock above. `true` matches the non-production default so `navItems` keeps its
// UI Kit entry.
vi.mock("@/shared/config", () => ({
  isTacticusLinkEnabled: false,
  appEnvironment: "production",
  BUY_ME_A_COFFEE_URL: "https://coffee.example",
  DISCORD_INVITE_URL: "https://discord.example",
  isUiKitEnabled: true,
}))

vi.mock("@/widgets/account-menu/ui/player-data-sync-button", () => ({
  PlayerDataSyncButton: () => null,
}))
vi.mock("../providers/auth-control", () => ({
  AuthControl: () => <div data-testid="auth-account" />,
}))
vi.mock("../providers/userjot-feedback-button", () => ({
  UserJotFeedbackButton: () => <button data-testid="userjot-feedback-button" />,
}))
const tour = vi.hoisted(() => ({ running: false }))
vi.mock("@/shared/tour", () => ({
  TourButton: () => <button data-testid="tour-button" />,
  PageTourButton: () => null,
  useTour: () => ({ isRunning: tour.running }),
}))

import { DesktopShell as ControlledDesktopShell } from "./desktop-layout"
import type { NavItem } from "./nav-items"
import { filterVisibleNavItems, navItems } from "./nav-items"
import type { QuickAction, QuickSelection } from "./quick-actions"
import { resolveActiveNavigation } from "./resolve-active-navigation"
import { useSectionEntryPath } from "./use-section-entry-path"
import { hasNode } from "@/shared/lib"

const noQuickActions = { actions: [], select: () => false, flush: () => {} }

function identityEntryPath(item: NavItem) {
  return item.path
}

// Holds the menu state the way `ShellContent` does, so tests exercise the controlled shell. Signed in
// unless a test says otherwise.
function DesktopShell(
  props: Omit<
    ComponentProps<typeof ControlledDesktopShell>,
    "sectionExpanded" | "onSectionExpandedChange" | "quickActions"
  > &
    Partial<Pick<ComponentProps<typeof ControlledDesktopShell>, "quickActions">>
) {
  const [sectionExpanded, setSectionExpanded] = useState(true)

  return (
    <ControlledDesktopShell
      isAuthenticated
      quickActions={noQuickActions}
      {...props}
      onSectionExpandedChange={setSectionExpanded}
      sectionExpanded={sectionExpanded}
    />
  )
}

function LocationProbe() {
  const { pathname } = useLocation()
  return <span data-testid="location">{pathname}</span>
}

const homeItem = navItems.find((item) => item.path === "/home")!
const lookupItem = navItems.find((item) => item.path === "/library")!

// Exercises `DesktopShell` together with the real `useSectionEntryPath` hook, the same way
// `ShellContent` wires them in `app-shell.tsx`, so entry-path resolution is tested end to end.
function EntryPathHarness() {
  const { pathname } = useLocation()
  const { getEntryPath } = useSectionEntryPath(navItems, pathname)
  const { activeItem } = resolveActiveNavigation(navItems, pathname)

  return (
    <DesktopShell
      activeSection={activeItem}
      visibleItems={navItems}
      pageDescription="Lookup description"
      sectionTitle="Lookup"
      onCreateGoal={vi.fn()}
      getEntryPath={getEntryPath}
    />
  )
}

describe("DesktopShell", () => {
  it("draws a fixed-width rail with no collapse control", () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home description"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const rail = screen.getByTestId("desktop-rail")
    expect(rail).toHaveClass("w-22")
    expect(rail.querySelector("[aria-expanded]")).toBeNull()
    expect(document.querySelector('[data-slot="sidebar-trigger"]')).toBeNull()
    expect(
      screen.queryByRole("button", { name: "Toggle Sidebar" })
    ).not.toBeInTheDocument()
  })

  it("labels every rail entry under its icon", () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home description"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    for (const testId of [
      "tour-button",
      "desktop-create-goal-button",
      "desktop-nav-home",
      "desktop-nav-library",
    ]) {
      const entry = screen.getByTestId(testId)
      const label = entry.querySelector('[data-slot="nav-rail-label"]')
      expect(label).not.toBeNull()
      expect(label?.textContent).not.toBe("")
      expect(
        entry.querySelector('[data-slot="nav-rail-indicator"]')
      ).not.toBeNull()
    }
    expect(screen.getByTestId("desktop-nav-library")).toHaveTextContent(
      "library:section.label"
    )
    // The tools above the divider are round buttons; the sections keep the oval pill.
    expect(screen.getByTestId("tour-button")).toHaveAttribute(
      "data-shape",
      "circle"
    )
    expect(screen.getByTestId("desktop-create-goal-button")).toHaveAttribute(
      "data-shape",
      "circle"
    )
    expect(screen.getByTestId("desktop-nav-home")).toHaveAttribute(
      "data-shape",
      "pill"
    )
  })

  it("renders the page description beneath the page title in the header", () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Your account overview"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument()
    expect(screen.getByText("Your account overview")).toBeInTheDocument()
  })

  it("has no board link or other controls in the page header; feedback sits in the global bar", () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home description"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    expect(screen.queryByTestId("userjot-board-link")).toBeNull()
    expect(screen.queryByTestId("desktop-header-controls")).toBeNull()
    const bar = screen.getByTestId("desktop-top-bar")
    expect(
      within(bar).getByTestId("userjot-feedback-button")
    ).toBeInTheDocument()
    expect(screen.getAllByTestId("userjot-feedback-button")).toHaveLength(1)
  })

  it("puts the tour button first at the top of the rail, above Create Goal", () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const rail = screen.getByTestId("desktop-rail")
    const tools = screen.getByTestId("desktop-sidebar-tools")
    expect(rail.firstElementChild).toBe(tools)
    expect(tools.firstElementChild).toHaveAttribute(
      "data-testid",
      "tour-button"
    )
    const create = screen.getByTestId("desktop-create-goal-button")
    expect(
      tools.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(screen.queryByTestId("desktop-sidebar-footer")).toBeNull()
  })

  it("gives a guest no Create Goal, Sync or Ctrl/Cmd+G, since both need an account", () => {
    const onCreateGoal = vi.fn()
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            isAuthenticated={false}
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Characters"
            sectionTitle="Library"
            onCreateGoal={onCreateGoal}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    expect(
      screen.queryByTestId("desktop-create-goal-button")
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("player-data-sync-button")
    ).not.toBeInTheDocument()
    expect(fireEvent.keyDown(window, { ctrlKey: true, key: "g" })).toBe(true)
    expect(onCreateGoal).not.toHaveBeenCalled()
  })

  it("shows just the child title (no breadcrumb) while the section menu is expanded", () => {
    render(
      <MemoryRouter initialEntries={["/library/machines-of-war"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Machines of War description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const title = screen.getByTestId("section-header-title")
    expect(title).toHaveTextContent("library:collections.machinesOfWar.label")
    expect(title).not.toHaveTextContent("Lookup")
    expect(screen.queryByTestId("section-header-breadcrumb")).toBeNull()
    // The panel header names the section.
    expect(
      within(screen.getByTestId("desktop-section-navigation")).getByText(
        "library:section.label"
      )
    ).toBeInTheDocument()
    expect(screen.getByText("Machines of War description")).toBeInTheDocument()
  })

  it("shows the 'Section /' path and reopen button in the page header while the menu is collapsed", () => {
    render(
      <MemoryRouter initialEntries={["/library/machines-of-war"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Machines of War description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByTestId("desktop-section-toggle"))

    const breadcrumb = screen.getByTestId("section-header-breadcrumb")
    expect(breadcrumb).toHaveTextContent("Lookup")
    expect(breadcrumb).toHaveTextContent("/")
    expect(screen.getByTestId("section-header-title")).toHaveTextContent(
      "library:collections.machinesOfWar.label"
    )
    // The whole panel column is released - no floating reopen control is left behind.
    expect(screen.queryByTestId("desktop-section-navigation")).toBeNull()
    expect(
      within(screen.getByRole("banner")).getByTestId("desktop-section-toggle")
    ).toHaveAttribute("aria-expanded", "false")
  })

  it("lists the section's pages from the breadcrumb's section name while the menu is collapsed", async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={["/library/machines-of-war"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Machines of War description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
          <LocationProbe />
        </TooltipProvider>
      </MemoryRouter>
    )

    expect(screen.queryByTestId("section-page-switcher")).toBeNull()
    fireEvent.click(screen.getByTestId("desktop-section-toggle"))

    const switcher = screen.getByTestId("section-page-switcher")
    expect(switcher).toHaveTextContent("Lookup")
    await user.click(switcher)

    const menu = await screen.findByRole("menu")
    const items = within(menu).getAllByRole("menuitem")
    expect(items).toHaveLength(lookupItem.children?.length ?? 0)
    const current = within(menu).getByTestId(
      "section-page-/library/machines-of-war"
    )
    expect(current).toHaveAttribute("aria-current", "page")

    await user.click(within(menu).getByTestId("section-page-/library/npcs"))
    expect(screen.getByTestId("location")).toHaveTextContent("/library/npcs")
    // Switching pages leaves the menu collapsed.
    expect(screen.getByTestId("desktop-section-toggle")).toHaveAttribute(
      "aria-expanded",
      "false"
    )
  })

  it("lists the Plan section children with an icon each and no count badge", () => {
    const planItem = navItems.find((item) => item.path === "/plan")!
    render(
      <MemoryRouter initialEntries={["/plan/goals"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={planItem}
            pageDescription="Plan"
            sectionTitle="Plan"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const menu = screen.getByTestId("desktop-section-navigation")
    const links = within(menu).getAllByRole("link")
    expect(links).toHaveLength(7)
    links.forEach((link) =>
      expect(link.querySelector("svg, img")).not.toBeNull()
    )
    expect(within(menu).queryByTestId("section-goals-count")).toBeNull()
    // The panel is a sibling column of the page header's column, not nested under the header.
    const header = screen.getByRole("banner")
    expect(menu.contains(header)).toBe(false)
    expect(header.parentElement).toBe(menu.parentElement?.nextElementSibling)
  })

  it("lists only Collection in the My Game section menu for an anonymous user", () => {
    const visible = filterVisibleNavItems(navItems, false)
    const myGame = visible.find((item) => item.path === "/my-game")!
    render(
      <MemoryRouter initialEntries={["/my-game/collection"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={visible}
            activeSection={myGame}
            pageDescription="Collection"
            sectionTitle="My Game"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const menu = screen.getByTestId("desktop-section-navigation")
    expect(
      within(menu)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toEqual(["/my-game/collection"])
    expect(screen.getByTestId("desktop-nav-my-game")).toBeVisible()
    expect(screen.queryByTestId("desktop-nav-plan")).not.toBeInTheDocument()
  })

  it("lists every child page in the persistent section menu, not the header", () => {
    render(
      <MemoryRouter initialEntries={["/library/machines-of-war"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const header = screen.getByTestId("section-header-title")
    expect(
      within(header).queryByRole("link", {
        name: "library:collections.machinesOfWar.label",
      })
    ).not.toBeInTheDocument()

    const menu = screen.getByRole("navigation", {
      name: "nav.sectionNavigation library:section.label",
    })
    expect(
      within(menu).getByRole("link", {
        name: "library:collections.machinesOfWar.label",
      })
    ).toHaveAttribute("aria-current", "page")
    for (const key of ["characters", "npcs", "raidBosses", "shops"]) {
      expect(
        within(menu).getByRole("link", {
          name: `library:collections.${key}.label`,
        })
      ).not.toHaveAttribute("aria-current")
    }
    // The old hover flyout is gone.
    expect(screen.queryByTestId("nav-children-flyout")).not.toBeInTheDocument()
  })

  it("keeps sibling links visible and marks the nested route's collection active", () => {
    render(
      <MemoryRouter initialEntries={["/library/characters/some-character"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const menu = screen.getByTestId("desktop-section-navigation")
    expect(
      within(menu).getByRole("link", {
        name: "library:collections.characters.label",
      })
    ).toHaveAttribute("aria-current", "page")
    expect(within(menu).getAllByRole("link")).toHaveLength(9)
    expect(screen.getByTestId("desktop-nav-library")).toHaveAttribute(
      "data-active",
      "true"
    )
  })

  it("shows the Guild section's menu and no column for childless Home", () => {
    const guildItem = navItems.find((item) => item.path === "/guild")!
    const { rerender } = render(
      <MemoryRouter initialEntries={["/guild/members"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={guildItem}
            pageDescription="Guild"
            sectionTitle="Guild"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const sectionMenu = within(screen.getByTestId("desktop-section-navigation"))
    expect(sectionMenu.getAllByRole("link")).toHaveLength(12)
    // Guild's children sit in three labelled groups: Guild, Guild Raid, then Guild War.
    expect(
      sectionMenu.getAllByTestId("nav-group-label").map((l) => l.textContent)
    ).toEqual([
      "guild.groups.guild",
      "guild.groups.guildRaid",
      "guild.groups.guildWar",
    ])
    expect(
      sectionMenu.getByRole("list", { name: "guild.groups.guildWar" })
    ).toBeInTheDocument()

    rerender(
      <MemoryRouter initialEntries={["/guild/members"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    expect(
      screen.queryByTestId("desktop-section-navigation")
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId("desktop-section-toggle")
    ).not.toBeInTheDocument()
  })

  it("collapses the section menu, hands focus to the header reopen control, and restores it", () => {
    render(
      <MemoryRouter initialEntries={["/library/characters"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const collapse = screen.getByTestId("desktop-section-toggle")
    // The key hint moved into the tooltip, so the row keeps its room for the section name.
    expect(within(collapse).queryByTestId("section-shortcut-hint")).toBeNull()
    expect(collapse).toHaveAttribute("aria-keyshortcuts")
    expect(collapse).toHaveAttribute("aria-expanded", "true")
    expect(collapse).toHaveAttribute("aria-controls")
    collapse.focus()

    fireEvent.click(collapse)

    // Links leave the DOM (and tab order) with the column; the reopen button takes focus.
    expect(screen.queryByTestId("desktop-section-navigation")).toBeNull()
    // The column stays mounted to animate its width, but is inert, hidden, and reduced-motion safe.
    const column = screen.getByTestId("desktop-section-column")
    expect(column).toHaveAttribute("inert")
    expect(column).toHaveAttribute("aria-hidden", "true")
    expect(column).toHaveClass(
      "invisible",
      "w-0",
      "motion-reduce:transition-none"
    )
    const reopen = screen.getByTestId("desktop-section-toggle")
    expect(reopen).toHaveAttribute("aria-keyshortcuts")
    expect(reopen).toHaveAttribute("aria-expanded", "false")
    expect(reopen).toHaveFocus()

    fireEvent.click(reopen)

    const menu = screen.getByTestId("desktop-section-navigation")
    expect(within(menu).getAllByRole("link")).toHaveLength(9)
    expect(screen.getByTestId("desktop-section-toggle")).toHaveAttribute(
      "aria-expanded",
      "true"
    )
    expect(screen.getByTestId("desktop-section-toggle")).toHaveFocus()
    expect(screen.getByTestId("desktop-section-column")).not.toHaveAttribute(
      "inert"
    )
  })

  it("names and explains the collapse row in its tooltip, with the key hint", async () => {
    render(
      <MemoryRouter initialEntries={["/library/characters"]}>
        <TooltipProvider delayDuration={0}>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    await userEvent.hover(screen.getByTestId("desktop-section-toggle"))
    const toggleTip = await screen.findByRole("tooltip")
    expect(toggleTip).toHaveTextContent("nav.collapseSection")
    expect(toggleTip).toHaveTextContent("nav.collapseSectionDescription")
    expect(toggleTip).toHaveTextContent(/Ctrl\+B|⌘B/)
  })

  it("names and explains each child page in its tooltip", async () => {
    render(
      <MemoryRouter initialEntries={["/library/characters"]}>
        <TooltipProvider delayDuration={0}>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const npcs = within(
      screen.getByTestId("desktop-section-navigation")
    ).getByRole("link", { name: /library:collections\.npcs\.label/ })
    await userEvent.hover(npcs)
    const tip = await screen.findByRole("tooltip")
    expect(tip).toHaveTextContent("library:collections.npcs.description")
    expect(tip).toHaveTextContent("library:collections.npcs.label")
  })

  it("Ctrl+B toggles the section menu, never the main rail, even from a focused input", () => {
    render(
      <MemoryRouter initialEntries={["/library/characters"]}>
        <TooltipProvider>
          <input data-testid="outside-input" />
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )
    const input = screen.getByTestId("outside-input")
    input.focus()

    expect(fireEvent.keyDown(input, { ctrlKey: true, key: "b" })).toBe(false)
    expect(screen.queryByTestId("desktop-section-navigation")).toBeNull()
    // Focus was outside the panel, so it is left where it was.
    expect(input).toHaveFocus()

    fireEvent.keyDown(input, { metaKey: true, key: "b" })
    expect(screen.getByTestId("desktop-section-navigation")).toBeInTheDocument()

    // Key repeat is ignored.
    fireEvent.keyDown(input, { ctrlKey: true, key: "b", repeat: true })
    expect(screen.getByTestId("desktop-section-navigation")).toBeInTheDocument()
  })

  it("Ctrl+B moves focus to the reopen button when it hides the panel holding focus", async () => {
    render(
      <MemoryRouter initialEntries={["/library/characters"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )
    const link = within(
      screen.getByTestId("desktop-section-navigation")
    ).getAllByRole("link")[0]
    if (!link) throw new Error("expected a section link")
    link.focus()

    fireEvent.keyDown(link, { ctrlKey: true, key: "b" })

    expect(screen.getByTestId("desktop-section-toggle")).toHaveFocus()
    // Focus shows its tooltip: the label, then the shortcut as a key.
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      /(Ctrl\+B|⌘B)$/
    )
  })

  it("Ctrl+B does nothing on a childless page", () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    expect(fireEvent.keyDown(window, { ctrlKey: true, key: "b" })).toBe(true)
  })

  it("names and explains a rail entry in its tooltip", async () => {
    render(
      <MemoryRouter initialEntries={["/library/characters"]}>
        <TooltipProvider delayDuration={0}>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )
    const home = screen.getByTestId("desktop-nav-home")

    await userEvent.hover(home)
    const tip = await screen.findByRole("tooltip")
    expect(tip).toHaveTextContent("nav.home")
    expect(tip).toHaveTextContent("nav.homeDescription")
  })

  it("keeps the section menu choice through sibling, cross-section, and childless navigation", () => {
    function NavigatingShell() {
      const { pathname } = useLocation()
      const { activeItem } = resolveActiveNavigation(navItems, pathname)

      return (
        <>
          <Link to="/library/npcs">npcs</Link>
          <Link to="/home">home</Link>
          <Link to="/dailies/raids">dailies</Link>
          <DesktopShell
            activeSection={activeItem}
            getEntryPath={identityEntryPath}
            onCreateGoal={vi.fn()}
            pageDescription="d"
            sectionTitle="t"
            visibleItems={navItems}
          />
        </>
      )
    }

    render(
      <MemoryRouter initialEntries={["/library/characters"]}>
        <TooltipProvider>
          <NavigatingShell />
        </TooltipProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByTestId("desktop-section-toggle"))

    const sectionExpanded = () =>
      screen
        .queryByTestId("desktop-section-toggle")
        ?.getAttribute("aria-expanded")

    fireEvent.click(screen.getByText("npcs")) // sibling
    expect(sectionExpanded()).toBe("false")

    fireEvent.click(screen.getByText("dailies")) // cross-section
    expect(sectionExpanded()).toBe("false")

    fireEvent.click(screen.getByText("home")) // childless: no column, choice kept
    expect(sectionExpanded()).toBeUndefined()

    fireEvent.click(screen.getByText("dailies"))
    expect(sectionExpanded()).toBe("false")
  })

  it("renders the global bar once, with search and account, and no sidebar duplicates", () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const bar = screen.getByTestId("desktop-top-bar")
    expect(
      within(bar).getByTestId("desktop-navigation-search")
    ).toBeInTheDocument()
    expect(within(bar).getByTestId("auth-account")).toBeInTheDocument()
    expect(screen.getAllByTestId("desktop-navigation-search")).toHaveLength(1)
    expect(screen.getAllByTestId("auth-account")).toHaveLength(1)
    expect(screen.getAllByTestId("app-header-logo")).toHaveLength(1)

    const sidebar = screen.getByTestId("desktop-rail")
    expect(
      within(sidebar).getByTestId("desktop-create-goal-button")
    ).toBeInTheDocument()
    expect(
      within(sidebar).queryByTestId("desktop-navigation-search")
    ).not.toBeInTheDocument()
  })

  it("links the top-bar logo to Home when signed in", () => {
    render(
      <MemoryRouter initialEntries={["/plan"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
            isAuthenticated
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const link = screen.getByTestId("app-logo-home-link")
    expect(link).toHaveAttribute("href", "/home")
    expect(link).toContainElement(screen.getByTestId("app-header-logo"))
  })

  it("still finds and searches the full hierarchy via navigation search", () => {
    render(
      <MemoryRouter initialEntries={["/library/machines-of-war"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByTestId("desktop-navigation-search"))
    fireEvent.change(screen.getByRole("combobox", { name: "nav.search" }), {
      target: { value: "library:collections.machinesOfWar.label" },
    })

    // Ranked results are one flat list: the child stands alone, its section as a breadcrumb.
    const mowResult = screen.getByRole("option", {
      name: /^library:collections\.machinesOfWar\.label/,
    })
    expect(mowResult).toHaveTextContent("· library:section.label")
    expect(mowResult).toHaveAttribute("aria-current", "page")
    expect(mowResult).toHaveAttribute("href", "/library/machines-of-war")
    expect(
      screen.queryByRole("option", { name: /^library:section\.label/ })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("option", {
        name: /^library:collections\.characters\.label/,
      })
    ).not.toBeInTheDocument()
  })

  it("shows each result's description beneath its label in navigation search, for top-level and child items", () => {
    render(
      <MemoryRouter initialEntries={["/library/machines-of-war"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByTestId("desktop-navigation-search"))
    const dialog = screen.getByTestId("desktop-navigation-dialog")

    expect(
      within(dialog).getByText("library:section.description")
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText("library:collections.machinesOfWar.description")
    ).toBeInTheDocument()
  })

  it("finds an item by a query that only matches its description", () => {
    render(
      <MemoryRouter initialEntries={["/library/machines-of-war"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={lookupItem}
            pageDescription="Lookup description"
            sectionTitle="Lookup"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByTestId("desktop-navigation-search"))
    fireEvent.change(screen.getByRole("combobox", { name: "nav.search" }), {
      target: { value: "library:collections.npcs.description" },
    })

    expect(
      screen.getByRole("option", { name: /^library:collections\.npcs\.label/ })
    ).toBeInTheDocument()
  })

  it("toggles navigation search with Ctrl/Cmd+K regardless of focus, and shows the shortcut hint", () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home description"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    expect(screen.getByTestId("desktop-navigation-search")).toHaveTextContent(
      "Ctrl+K"
    )
    expect(
      screen.queryByTestId("desktop-navigation-dialog")
    ).not.toBeInTheDocument()

    // Focus is on the document body, not any particular control, when the shortcut fires.
    fireEvent.keyDown(window, { key: "k", ctrlKey: true })
    expect(screen.getByTestId("desktop-navigation-dialog")).toBeVisible()

    fireEvent.keyDown(window, { key: "k", ctrlKey: true })
    expect(
      screen.queryByTestId("desktop-navigation-dialog")
    ).not.toBeInTheDocument()
  })

  it("closes navigation search with Ctrl/Cmd+K from its focused input, and Escape returns focus to the launcher", async () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home description"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    const launcher = screen.getByTestId("desktop-navigation-search")
    launcher.focus()
    fireEvent.click(launcher)
    const input = screen.getByRole("combobox", { name: "nav.search" })
    input.focus()

    fireEvent.keyDown(input, { key: "k", ctrlKey: true })
    expect(
      screen.queryByTestId("desktop-navigation-dialog")
    ).not.toBeInTheDocument()

    launcher.focus()
    fireEvent.click(launcher)
    fireEvent.keyDown(screen.getByRole("combobox", { name: "nav.search" }), {
      key: "Escape",
    })
    expect(
      screen.queryByTestId("desktop-navigation-dialog")
    ).not.toBeInTheDocument()
    await vi.waitFor(() => expect(launcher).toHaveFocus())
  })

  it("triggers Create Goal with Ctrl/Cmd+G and announces the shortcut", () => {
    const onCreateGoal = vi.fn()
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home description"
            sectionTitle="Home"
            onCreateGoal={onCreateGoal}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    // The key hint is in the tooltip; the button announces it.
    expect(screen.getByTestId("desktop-create-goal-button")).toHaveAttribute(
      "aria-keyshortcuts",
      "Control+G"
    )

    fireEvent.keyDown(window, { key: "g", ctrlKey: true })

    expect(onCreateGoal).toHaveBeenCalledTimes(1)
  })

  it("navigates a multi-child section to its default child on first visit this session", () => {
    render(
      <MemoryRouter initialEntries={["/home"]}>
        <TooltipProvider>
          <EntryPathHarness />
        </TooltipProvider>
      </MemoryRouter>
    )

    expect(screen.getByTestId("desktop-nav-library")).toHaveAttribute(
      "href",
      "/library"
    )
  })

  it("navigates a multi-child section to its last-visited child after visiting one", () => {
    render(
      <MemoryRouter initialEntries={["/library/machines-of-war"]}>
        <TooltipProvider>
          <EntryPathHarness />
        </TooltipProvider>
      </MemoryRouter>
    )

    // Switch to a different top-level section - Lookup's sidebar link should now remember /mow.
    fireEvent.click(screen.getByTestId("desktop-nav-my-game"))

    expect(screen.getByTestId("desktop-nav-library")).toHaveAttribute(
      "href",
      "/library/machines-of-war"
    )
  })

  it("treats Dailies as a multi-child section too, once it has children", () => {
    render(
      <MemoryRouter initialEntries={["/dailies/guild-raids"]}>
        <TooltipProvider>
          <EntryPathHarness />
        </TooltipProvider>
      </MemoryRouter>
    )

    // Switch to a different top-level section - Dailies' sidebar link should now remember /guild-raids.
    fireEvent.click(screen.getByTestId("desktop-nav-home"))

    expect(screen.getByTestId("desktop-nav-dailies")).toHaveAttribute(
      "href",
      "/dailies/guild-raids"
    )
  })

  it("lists Legendary Events after Dailies and before Guild, entering through the section root", () => {
    render(
      <MemoryRouter initialEntries={["/home"]}>
        <TooltipProvider>
          <EntryPathHarness />
        </TooltipProvider>
      </MemoryRouter>
    )

    const links = Array.from(
      screen
        .getByTestId("primary-nav")
        .querySelectorAll<HTMLAnchorElement>('[data-testid^="desktop-nav-"]')
    ).map((link) => link.dataset.testid)
    expect(links.indexOf("desktop-nav-legendary-events")).toBe(
      links.indexOf("desktop-nav-dailies") + 1
    )
    expect(links.indexOf("desktop-nav-guild")).toBe(
      links.indexOf("desktop-nav-legendary-events") + 1
    )
    // The section root is the hub (see pages/legendary-events/route.tsx).
    expect(screen.getByTestId("desktop-nav-legendary-events")).toHaveAttribute(
      "href",
      "/legendary-events"
    )
  })

  it("finds Legendary Events by 'legendary' in navigation search", () => {
    render(
      <MemoryRouter initialEntries={["/home"]}>
        <TooltipProvider>
          <DesktopShell
            visibleItems={navItems}
            activeSection={homeItem}
            pageDescription="Home description"
            sectionTitle="Home"
            onCreateGoal={vi.fn()}
            getEntryPath={identityEntryPath}
          />
        </TooltipProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByTestId("desktop-navigation-search"))
    fireEvent.change(screen.getByRole("combobox", { name: "nav.search" }), {
      target: { value: "legendary" },
    })

    const result = screen.getByRole("option", {
      name: /^legendaryEvents\.tabs\.allEvents/,
    })
    expect(result).toHaveAttribute("href", "/legendary-events")
    expect(result).toHaveTextContent(
      "legendaryEvents.tabs.allEventsDescription"
    )
  })

  it("returns Guild to its last tab and keeps no-children sections on their own route", () => {
    render(
      <MemoryRouter initialEntries={["/guild/settings"]}>
        <TooltipProvider>
          <EntryPathHarness />
        </TooltipProvider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByTestId("desktop-nav-home"))

    expect(screen.getByTestId("desktop-nav-guild")).toHaveAttribute(
      "href",
      "/guild/settings"
    )
    expect(screen.getByTestId("desktop-nav-home")).toHaveAttribute(
      "href",
      "/home"
    )
  })
})

describe("DesktopShell quick actions in navigation search", () => {
  const actionOf = (
    id: QuickAction["id"],
    label: string,
    extra: Partial<QuickAction> = {}
  ): QuickAction => ({
    id,
    icon: (() => null) as unknown as QuickAction["icon"],
    label,
    description: `${label} description`,
    keywords: [],
    ...extra,
  })

  function renderWithActions(actions: QuickAction[]) {
    const quickActions = {
      actions,
      select: vi.fn((id: QuickSelection) => {
        const found = actions.find((action) => action.id === id)
        return !!found && !hasNode(found.disabledReason)
      }),
      flush: vi.fn(),
    }
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            activeSection={homeItem}
            getEntryPath={identityEntryPath}
            onCreateGoal={vi.fn()}
            pageDescription="Home description"
            quickActions={quickActions}
            sectionTitle="Home"
            visibleItems={navItems}
          />
        </TooltipProvider>
      </MemoryRouter>
    )
    fireEvent.click(screen.getByTestId("desktop-navigation-search"))
    return quickActions
  }

  it("lists Quick actions before the Pages links, with the first row highlighted", () => {
    renderWithActions([actionOf("createGoal", "Create Goal")])
    const dialog = within(screen.getByTestId("desktop-navigation-dialog"))

    expect(
      dialog
        .getAllByRole("group")
        .map(
          (group) =>
            document.getElementById(group.getAttribute("aria-labelledby") ?? "")
              ?.textContent
        )
    ).toEqual(["nav.quickActions.heading", "nav.quickActions.pagesHeading"])
    const action = dialog.getByRole("option", { name: /Create Goal/ })
    expect(action).toHaveAttribute("aria-selected", "true")
    expect(dialog.getByRole("option", { name: /^nav\.home/ })).toHaveAttribute(
      "href",
      "/home"
    )
  })

  it("moves the highlight with the arrow keys and opens the highlighted page with Enter", async () => {
    renderWithActions([actionOf("createGoal", "Create Goal")])
    const input = screen.getByRole("combobox", { name: "nav.search" })

    fireEvent.keyDown(input, { key: "ArrowDown" })
    const home = screen.getByRole("option", { name: /^nav\.home/ })
    expect(home).toHaveAttribute("aria-selected", "true")
    await vi.waitFor(() =>
      expect(input).toHaveAttribute("aria-activedescendant", home.id)
    )

    fireEvent.keyDown(input, { key: "Enter" })
    await vi.waitFor(() =>
      expect(
        screen.queryByTestId("desktop-navigation-dialog")
      ).not.toBeInTheDocument()
    )
  })

  it("selects an action on click, closes search, and dispatches only after the dialog has closed", async () => {
    const quickActions = renderWithActions([
      actionOf("createGoal", "Create Goal"),
    ])

    fireEvent.click(screen.getByRole("option", { name: /Create Goal/ }))

    expect(quickActions.select).toHaveBeenCalledWith("createGoal")
    expect(
      screen.queryByTestId("desktop-navigation-dialog")
    ).not.toBeInTheDocument()
    await vi.waitFor(() => expect(quickActions.flush).toHaveBeenCalledTimes(1))
    await vi.waitFor(() =>
      expect(screen.getByTestId("desktop-navigation-search")).toHaveFocus()
    )
  })

  it("runs nothing while typing, and runs the highlighted top hit on Enter", () => {
    const quickActions = renderWithActions([actionOf("sync", "Sync", {})])
    const input = screen.getByRole("combobox", { name: "nav.search" })

    fireEvent.change(input, { target: { value: "sync" } })
    expect(quickActions.select).not.toHaveBeenCalled()
    expect(screen.getByRole("option", { name: /Sync/ })).toHaveAttribute(
      "aria-selected",
      "true"
    )

    fireEvent.keyDown(input, { key: "Enter" })
    expect(quickActions.select).toHaveBeenCalledExactlyOnceWith("sync")
  })

  it("keeps a disabled action visible with its explanation and leaves search open on click", () => {
    const quickActions = renderWithActions([
      actionOf("sync", "Sync", { disabledReason: "Syncing 1/2" }),
    ])
    const row = screen.getByRole("option", { name: /Sync/ })

    expect(row).toHaveAttribute("aria-disabled", "true")
    expect(row).toHaveTextContent("Syncing 1/2")
    fireEvent.click(row)
    expect(quickActions.select).not.toHaveBeenCalled()
    expect(screen.getByTestId("desktop-navigation-dialog")).toBeVisible()
  })

  it("filters actions and pages independently and shows one no-results message only when both are empty", () => {
    renderWithActions([
      actionOf("createProject", "New project", { keywords: ["proj"] }),
    ])
    const input = screen.getByRole("combobox", { name: "nav.search" })
    const dialog = within(screen.getByTestId("desktop-navigation-dialog"))

    fireEvent.change(input, { target: { value: "new project" } })
    expect(dialog.getByRole("option", { name: /New project/ })).toBeVisible()
    expect(
      dialog.queryByText("nav.quickActions.pagesHeading")
    ).not.toBeInTheDocument()
    expect(dialog.queryByText("nav.noResults")).not.toBeInTheDocument()

    fireEvent.change(input, { target: { value: "zzzz-nothing" } })
    expect(dialog.getByText("nav.noResults")).toBeVisible()
    expect(dialog.queryAllByRole("group")).toHaveLength(0)

    fireEvent.click(dialog.getByRole("button", { name: "nav.clearSearch" }))
    expect(input).toHaveValue("")
    expect(dialog.getByRole("option", { name: /New project/ })).toBeVisible()
  })
})

describe("DesktopShell game entities in navigation search", () => {
  const calgar = {
    kind: "characters" as const,
    id: "ultraCalgar",
    name: "Marneus Calgar",
    searchNames: ["calgar"],
    to: "/library/characters/ultraCalgar",
  }
  const createGoal: QuickAction = {
    id: "createGoal",
    icon: (() => null) as unknown as QuickAction["icon"],
    label: "Create Goal",
    description: "Open the new goal form",
    keywords: [],
  }

  beforeEach(() => {
    entityIndex.entities = [calgar]
  })
  afterEach(() => {
    entityIndex.entities = []
  })

  const open = () => {
    const quickActions = {
      actions: [createGoal],
      select: vi.fn(() => true),
      flush: vi.fn(),
    }
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            activeSection={homeItem}
            getEntryPath={identityEntryPath}
            onCreateGoal={vi.fn()}
            pageDescription="Home description"
            quickActions={quickActions}
            sectionTitle="Home"
            visibleItems={navItems}
          />
        </TooltipProvider>
      </MemoryRouter>
    )
    fireEvent.click(screen.getByTestId("desktop-navigation-search"))
    return quickActions
  }

  it("finds a unit by name, offers a goal for it and Collection searched for the query", () => {
    const quickActions = open()
    const dialog = within(screen.getByTestId("desktop-navigation-dialog"))

    fireEvent.change(screen.getByRole("combobox", { name: "nav.search" }), {
      target: { value: "calgar" },
    })

    const characters = within(dialog.getByTestId("entities-characters"))
    expect(
      characters.getByRole("option", { name: /Marneus Calgar/ })
    ).toHaveAttribute("href", "/library/characters/ultraCalgar")
    expect(
      characters.getByRole("option", { name: /findInCollection/ })
    ).toHaveAttribute("href", "/my-game/collection?q=calgar")

    fireEvent.click(dialog.getByTestId("quick-action-unitGoal"))
    expect(quickActions.select).toHaveBeenCalledWith({
      createGoalFor: { entityType: "Character", entityId: "ultraCalgar" },
    })
  })

  it("lists no entities for a one-letter query", () => {
    open()

    fireEvent.change(screen.getByRole("combobox", { name: "nav.search" }), {
      target: { value: "m" },
    })

    expect(screen.queryByTestId("entities-characters")).not.toBeInTheDocument()
  })
})

describe("DesktopShell navigation search usage analytics", () => {
  const calgar = {
    kind: "characters" as const,
    id: "ultraCalgar",
    name: "Marneus Calgar",
    searchNames: [],
    to: "/library/characters/ultraCalgar",
  }

  beforeEach(() => {
    analytics.captureEvent.mockClear()
    entityIndex.entities = [calgar]
  })
  afterEach(() => {
    entityIndex.entities = []
  })

  const renderShell = () =>
    render(
      <MemoryRouter>
        <TooltipProvider>
          <DesktopShell
            activeSection={homeItem}
            getEntryPath={identityEntryPath}
            onCreateGoal={vi.fn()}
            pageDescription="Home description"
            sectionTitle="Home"
            visibleItems={navItems}
          />
        </TooltipProvider>
      </MemoryRouter>
    )
  const eventTypes = () =>
    analytics.captureEvent.mock.calls.map(
      (call: unknown[]) => (call[0] as { type: string }).type
    )

  it("reports the opening and a keyboard pick with the query's length, never its text", () => {
    renderShell()
    fireEvent.click(screen.getByTestId("desktop-navigation-search"))
    const input = screen.getByRole("combobox", { name: "nav.search" })

    fireEvent.change(input, { target: { value: "calgar" } })
    fireEvent.keyDown(input, { key: "Enter" })

    expect(analytics.captureEvent.mock.calls).toEqual([
      [
        {
          type: "navigation_search_opened",
          source: "topBar",
          viewMode: "desktop",
        },
      ],
      [
        {
          type: "navigation_search_item_selected",
          itemKind: "characters",
          target: "ultraCalgar",
          group: "characters",
          position: 1,
          queryLength: 6,
          method: "keyboard",
          viewMode: "desktop",
        },
      ],
    ])
    expect(
      screen.queryByTestId("desktop-navigation-dialog")
    ).not.toBeInTheDocument()
  })

  it("reports a pointer pick of a page by its nav path", () => {
    renderShell()
    fireEvent.keyDown(window, { key: "k", ctrlKey: true })

    const home = screen.getByRole("option", { name: /^nav\.home/ })
    fireEvent.pointerDown(home)
    fireEvent.click(home)

    expect(analytics.captureEvent).toHaveBeenCalledWith({
      type: "navigation_search_opened",
      source: "shortcut",
      viewMode: "desktop",
    })
    expect(analytics.captureEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "navigation_search_item_selected",
        itemKind: "page",
        target: "/home",
        group: "pages",
        queryLength: 0,
        method: "pointer",
      })
    )
    expect(eventTypes()).not.toContain("navigation_search_dismissed")
  })

  it("reports a close without a pick with the query's length and the rows listed", () => {
    renderShell()
    fireEvent.click(screen.getByTestId("desktop-navigation-search"))
    const input = screen.getByRole("combobox", { name: "nav.search" })

    fireEvent.change(input, { target: { value: " zzq " } })
    fireEvent.keyDown(input, { key: "Escape" })

    expect(analytics.captureEvent).toHaveBeenLastCalledWith({
      type: "navigation_search_dismissed",
      queryLength: 3,
      resultCount: 0,
      viewMode: "desktop",
    })
    expect(eventTypes()).not.toContain("navigation_search_item_selected")
  })

  it("starts each opening with an empty field", () => {
    renderShell()
    fireEvent.click(screen.getByTestId("desktop-navigation-search"))
    fireEvent.change(screen.getByRole("combobox", { name: "nav.search" }), {
      target: { value: "raids" },
    })
    fireEvent.keyDown(screen.getByRole("combobox", { name: "nav.search" }), {
      key: "Escape",
    })

    fireEvent.click(screen.getByTestId("desktop-navigation-search"))
    expect(screen.getByRole("combobox", { name: "nav.search" })).toHaveValue("")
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

function renderDesktopRoutes(initialEntry = "/home") {
  const shell = (
    <DesktopShell
      activeSection={homeItem}
      visibleItems={navItems}
      pageDescription={undefined}
      sectionTitle="Home"
      onCreateGoal={vi.fn()}
      getEntryPath={identityEntryPath}
    />
  )
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <TooltipProvider>
        <Routes>
          <Route element={shell}>
            <Route element={<NeverLoads />} path="/pending" />
            <Route element={<StubPage />} path="*" />
          </Route>
        </Routes>
      </TooltipProvider>
    </MemoryRouter>
  )
}

describe("DesktopShell landmarks and focus", () => {
  beforeEach(() => {
    tour.running = false
  })

  it("renders the page inside one main landmark with the navigation outside it", () => {
    renderDesktopRoutes()

    const main = screen.getByRole("main")
    expect(main).toContainElement(screen.getByText("Page body"))
    expect(main).not.toContainElement(screen.getByTestId("primary-nav"))
    expect(main).not.toContainElement(screen.getByRole("heading", { level: 1 }))
  })

  it("makes the skip link the first tab stop and moves focus into main", async () => {
    const user = userEvent.setup()
    renderDesktopRoutes()

    await user.tab()
    expect(
      screen.getByRole("link", { name: "nav.skipToContent" })
    ).toHaveFocus()
    await user.keyboard("{Enter}")
    expect(screen.getByRole("main")).toHaveFocus()
  })

  it("focuses the page h1 after navigation, but not on load or a query-only change", async () => {
    const user = userEvent.setup()
    renderDesktopRoutes()
    expect(document.body).toHaveFocus()

    const filter = screen.getByRole("link", { name: "Filter" })
    await user.click(filter)
    expect(filter).toHaveFocus()

    await user.click(screen.getByRole("link", { name: "Next page" }))
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus()
  })

  it("leaves focus alone while the tour is running", async () => {
    tour.running = true
    const user = userEvent.setup()
    renderDesktopRoutes()

    const next = screen.getByRole("link", { name: "Next page" })
    await user.click(next)
    expect(next).toHaveFocus()
  })

  it("announces the lazy page fallback as a localized status", () => {
    renderDesktopRoutes("/pending")

    expect(
      screen.getByRole("status", { name: "common.loading" })
    ).toBeInTheDocument()
  })
})
