import { Suspense } from "react"
import { Outlet, useLocation } from "react-router"
import { Menu } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { isMobileNavV2Enabled } from "@/shared/config"
import { matchesNavPath } from "./find-active-child"
import { MobileBottomNavV2 } from "./mobile-bottom-nav-v2"
import { MobileHeader } from "./mobile-header"
import { MobileHeaderV2 } from "./mobile-header-v2"
import "./mobile-layout.css"
import { MobileMenuDrawer } from "./mobile-menu-drawer"
import {
  MobileCreateGoalSlot,
  MobileGuestSignUpSlot,
  MobileSyncSlot,
} from "./mobile-nav-actions"
import { mobileNavSectionTarget, useMobileNavTap } from "./mobile-nav-analytics"
import { MobileNavLink } from "./mobile-nav-link"
import {
  MOBILE_NAV_SLOT_CLASS,
  MobileNavIcon,
  MobileNavLabel,
} from "./mobile-nav-slot"
import type { NavItem } from "./nav-items"
import { preloadNavigationPalette } from "./navigation-palette-lazy"
import type { QuickActionsController } from "./quick-actions"
import { ScrollToTopButton } from "./scroll-to-top-button"
import { RouteLoadingFill } from "./route-loading-fill"
import { SkipLink } from "./skip-link"
import {
  useFocusPageHeadingOnNavigate,
  useScrollResetOnNavigate,
} from "./use-focus-page-heading"

export function MobileShell({
  activeSection,
  isAuthenticated,
  visibleItems,
  pageDescription,
  pageTitle,
  sectionTitle,
  onCreateGoal,
  quickActions,
}: {
  activeSection: NavItem | undefined
  isAuthenticated: boolean
  visibleItems: NavItem[]
  pageDescription: string | undefined
  pageTitle: string | undefined
  /** The section's name: the V2 header's page picker caption. */
  sectionTitle?: string
  onCreateGoal: () => void
  quickActions: QuickActionsController
}) {
  useFocusPageHeadingOnNavigate()
  useScrollResetOnNavigate()

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <SkipLink />
      {isMobileNavV2Enabled ? (
        <MobileHeaderV2
          activeSection={activeSection}
          isAuthenticated={isAuthenticated}
          items={visibleItems}
          pageTitle={pageTitle}
          quickActions={quickActions}
          sectionTitle={sectionTitle}
        />
      ) : (
        <MobileHeader
          activeSection={activeSection}
          isAuthenticated={isAuthenticated}
          pageDescription={pageDescription}
          pageTitle={pageTitle}
        />
      )}
      <main
        className="flex-1 pb-(--mobile-scroll-clearance) outline-hidden"
        id="main"
        tabIndex={-1}
      >
        <Suspense fallback={<RouteLoadingFill />}>
          <Outlet />
        </Suspense>
      </main>
      <ScrollToTopButton />
      {isMobileNavV2Enabled ? (
        <MobileBottomNavV2
          isAuthenticated={isAuthenticated}
          items={visibleItems}
        />
      ) : (
        <MobileBottomNav
          isAuthenticated={isAuthenticated}
          items={visibleItems}
          onCreateGoal={onCreateGoal}
          quickActions={quickActions}
        />
      )}
    </div>
  )
}

function MobileBottomNav({
  isAuthenticated,
  items,
  onCreateGoal,
  quickActions,
}: {
  isAuthenticated: boolean
  items: NavItem[]
  onCreateGoal: () => void
  quickActions: QuickActionsController
}) {
  // Also declares the `dailies` namespace: Dailies' child labels/descriptions live there instead
  // of `common.json` (see nav-items.ts), and `t()` needs it declared to type-check the union key.
  const { t } = useTranslation(["common", "dailies", "library", "gameUi"])
  const { pathname } = useLocation()
  const tap = useMobileNavTap("v1")
  const homeItem = items.find((item) => item.path === "/home")
  const goalsItem = items.find((item) => item.path === "/plan")
  const dailiesItem = items.find((item) => item.path === "/dailies")
  // A guest has no Home, Goals or Dailies; the two sections open to them take those slots instead.
  const libraryItem = items.find((item) => item.path === "/library")
  const myGameItem = items.find((item) => item.path === "/my-game")
  const barPaths = isAuthenticated
    ? ["/home", "/plan", "/dailies"]
    : ["/library", "/my-game"]
  const isMenuItemActive = items.some(
    (item) =>
      !barPaths.includes(item.path) && matchesNavPath(pathname, item.path)
  )
  const link = (item: NavItem | undefined) =>
    item ? (
      <MobileNavLink
        item={item}
        onTap={() => tap(mobileNavSectionTarget(item.path))}
        pathname={pathname}
      />
    ) : null

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex h-(--mobile-nav-height) border-t bg-topbar pb-[env(safe-area-inset-bottom)]"
      data-slot="mobile-bottom-nav"
      data-testid="primary-nav"
    >
      {isAuthenticated ? (
        <>
          {link(homeItem)}
          {link(goalsItem)}
          <MobileCreateGoalSlot
            onCreateGoal={() => {
              tap("createGoal")
              onCreateGoal()
            }}
          />
          <MobileSyncSlot onTap={() => tap("sync")} />
          {link(dailiesItem)}
        </>
      ) : (
        <>
          {link(libraryItem)}
          <MobileGuestSignUpSlot onTap={() => tap("signUp")} />
          {link(myGameItem)}
        </>
      )}
      <MobileMenuDrawer
        items={items}
        onOpen={() => tap("menu")}
        quickActions={quickActions}
        trigger={(menuOpen) => (
          <Pressable
            aria-label={t("nav.menu")}
            className={cn(
              MOBILE_NAV_SLOT_CLASS,
              "font-medium",
              menuOpen || isMenuItemActive
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
            data-testid="mobile-menu-trigger"
            onFocus={preloadNavigationPalette}
            onPointerEnter={preloadNavigationPalette}
            onTouchStart={preloadNavigationPalette}
          >
            <MobileNavIcon>
              <Menu className="size-icon" />
            </MobileNavIcon>
            <MobileNavLabel>{t("nav.menu")}</MobileNavLabel>
          </Pressable>
        )}
      />
    </nav>
  )
}
