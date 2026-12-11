import { useEffect } from "react"
import { useLocation } from "react-router"
import { Compass, PlusCircle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PlayerDataSyncButton } from "@/widgets/account-menu"
import { isMacPlatform } from "@/shared/lib"
import { useTour } from "@/shared/tour"
import { NavRailItem, NavTooltipBody } from "@/shared/ui"

import { matchesNavPath } from "./find-active-child"
import { NavLiveDot } from "./nav-live-dot"
import type { NavItem } from "./nav-items"

/**
 * The desktop main rail: always the same width, never collapsed. Every entry is an icon in an
 * indicator pill with its name below, and a tooltip naming it and explaining it. Tools come first
 * (tour, then Create goal and Sync for a signed-in user), then the sections.
 */
export function DesktopRail({
  isAuthenticated,
  visibleItems,
  onCreateGoal,
  getEntryPath,
}: {
  isAuthenticated: boolean
  visibleItems: NavItem[]
  onCreateGoal: () => void
  getEntryPath: (item: NavItem) => string
}) {
  const { t } = useTranslation()
  const mac = isMacPlatform()

  useEffect(() => {
    // Goals need an account: a guest's Ctrl/Cmd+G keeps the browser's own meaning.
    if (!isAuthenticated) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return
      if (!event.metaKey && !event.ctrlKey) return

      if (event.key === "g") {
        event.preventDefault()
        onCreateGoal()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isAuthenticated, onCreateGoal])

  return (
    <aside
      className="sticky top-(--desktop-top-bar-height) no-scrollbar flex h-[calc(100svh-var(--desktop-top-bar-height))] w-22 shrink-0 flex-col gap-1 self-start overflow-y-auto border-r bg-sidebar fade-b px-0.5 pt-3 pb-6 text-sidebar-foreground short:gap-0 short:pt-2"
      data-testid="desktop-rail"
    >
      <div data-testid="desktop-sidebar-tools">
        <RailTourButton />
      </div>
      {/* Goals and sync need an account, so a guest's rail has neither (they would do nothing); the
          top bar offers Sign in and Sign up instead. */}
      {isAuthenticated ? (
        <>
          <NavRailItem
            aria-keyshortcuts={mac ? "Meta+G" : "Control+G"}
            data-testid="desktop-create-goal-button"
            icon={<PlusCircle />}
            label={t("nav.newGoal")}
            onClick={onCreateGoal}
            shape="circle"
            tone="primary"
            tooltip={
              <NavTooltipBody
                description={t("nav.createGoalDescription")}
                shortcut={mac ? "⌘G" : "Ctrl+G"}
                title={t("nav.createGoal")}
              />
            }
          />
          <PlayerDataSyncButton />
        </>
      ) : null}
      <div
        aria-hidden="true"
        className="mx-3 my-2 h-px shrink-0 bg-sidebar-border short:my-1"
      />
      <nav aria-label={t("nav.primaryNavigation")} data-testid="primary-nav">
        <ul className="flex flex-col gap-1 short:gap-0">
          {visibleItems.map((item) => (
            <li key={item.path}>
              <RailNavLink getEntryPath={getEntryPath} item={item} />
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}

function RailTourButton() {
  const { t } = useTranslation()
  const { isRunning, startTour } = useTour()

  return (
    <NavRailItem
      aria-label={t("tour.start")}
      data-testid="tour-button"
      disabled={isRunning}
      icon={<Compass />}
      label={t("nav.tour")}
      onClick={startTour}
      shape="circle"
      tooltip={
        <NavTooltipBody
          description={t("nav.tourDescription")}
          title={t("tour.start")}
        />
      }
    />
  )
}

function RailNavLink({
  item,
  getEntryPath,
}: {
  item: NavItem
  getEntryPath: (item: NavItem) => string
}) {
  // Also declares the `dailies` namespace: Dailies' child labels/descriptions live there instead
  // of `common.json` (see nav-items.ts), and `t()` needs it declared to type-check the union key.
  const { t } = useTranslation(["common", "dailies", "library", "gameUi"])
  const { pathname } = useLocation()
  const label = t(item.labelKey)

  return (
    <NavRailItem
      active={matchesNavPath(pathname, item.path)}
      aria-current={pathname === item.path ? "page" : undefined}
      badge={<NavLiveDot className="top-0.5 right-2.5" corner item={item} />}
      data-testid={`desktop-nav-${item.path.slice(1)}`}
      // Lucide, not game art: the rail matches its Create goal, Sync and tour controls.
      icon={<item.icon />}
      label={label}
      to={getEntryPath(item)}
      tooltip={
        <NavTooltipBody description={t(item.descriptionKey)} title={label} />
      }
    />
  )
}
