import { useLocation } from "react-router"
import { Menu, Trophy } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { matchesNavPath } from "./find-active-child"
import { MobileMenuDrawer } from "./mobile-menu-drawer"
import { MobileSignUpFab, MobileSyncFab } from "./mobile-nav-actions"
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

/** The four sections on the pill, in order: Dailies sits in the middle of the screen. */
const BAR_PATHS = ["/home", "/plan", "/dailies", "/legendary-events"] as const

const FLOATING_SURFACE_CLASS =
  "h-17 rounded-full border bg-card shadow-lg shadow-black/40"

/**
 * The phone's bottom navigation: a floating pill with Home · Plan · Dailies · LE, a separate round
 * More button that opens the Menu sheet, and a floating Sync button above them (Sign up for a
 * guest). 92% of phone sessions stay inside those four sections (PostHog, Nov-Dec 2026), and Sync
 * is the most tapped bar action, so it keeps one tap. LE opens the running event, or All events.
 *
 * `items` is the full tree, so a guest sees the same bar; a sign-in-only section then leads to the
 * sign-in prompt. `menuItems` (sign-in-only pages dropped for a guest) fill the Menu sheet.
 */
export function MobileBottomNav({
  isAuthenticated,
  items,
  menuItems,
  quickActions,
}: {
  isAuthenticated: boolean
  items: NavItem[]
  menuItems: NavItem[]
  quickActions: QuickActionsController
}) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const tap = useMobileNavTap()
  const find = (path: string) => items.find((item) => item.path === path)
  // More is current on a Menu page the bar doesn't cover (not on a 404 or a page outside the Menu).
  const isMenuItemActive = menuItems.some(
    (item) =>
      BAR_PATHS.every((path) => !matchesNavPath(item.path, path)) &&
      matchesNavPath(pathname, item.path)
  )
  const link = (
    path: (typeof BAR_PATHS)[number],
    item: NavItem | undefined
  ) => {
    if (!item) return null
    const overrides =
      path === "/legendary-events"
        ? {
            icon: Trophy,
            label: t("nav.barLegendaryEvents"),
            // The running event's page while one is live, All events otherwise.
            to: item.liveEntryPath,
          }
        : path === "/dailies"
          ? { label: t("nav.barDailies") }
          : undefined
    return (
      <MobileNavLink
        key={item.path}
        {...overrides}
        item={item}
        onTap={() => tap(mobileNavSectionTarget(item.path))}
        pathname={pathname}
      />
    )
  }

  return (
    <>
      {isAuthenticated ? (
        <MobileSyncFab onTap={() => tap("sync")} />
      ) : (
        <MobileSignUpFab onTap={() => tap("signUp")} />
      )}
      {/* The fade lets content scroll out from under the floating bar instead of being cut off. */}
      <nav
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex h-[calc(var(--mobile-nav-height)+1.5rem)] items-end gap-2 bg-linear-to-t from-background from-45% to-transparent px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
        data-slot="mobile-bottom-nav"
        data-testid="primary-nav"
      >
        <div
          className={cn(
            FLOATING_SURFACE_CLASS,
            "pointer-events-auto flex min-w-0 flex-1 px-1"
          )}
          data-slot="mobile-bottom-nav-pill"
        >
          {BAR_PATHS.map((path) => link(path, find(path)))}
        </div>
        <MobileMenuDrawer
          items={menuItems}
          onOpen={() => tap("menu")}
          quickActions={quickActions}
          trigger={(menuOpen) => (
            <Pressable
              aria-label={t("nav.barMore")}
              className={cn(
                FLOATING_SURFACE_CLASS,
                MOBILE_NAV_SLOT_CLASS,
                "pointer-events-auto w-17 flex-none",
                menuOpen || isMenuItemActive
                  ? "font-semibold text-primary"
                  : "font-medium text-muted-foreground hover:text-foreground"
              )}
              data-testid="mobile-menu-trigger"
              onFocus={preloadNavigationPalette}
              onPointerEnter={preloadNavigationPalette}
              onTouchStart={preloadNavigationPalette}
            >
              <MobileNavIcon>
                <Menu className="size-icon" />
              </MobileNavIcon>
              <MobileNavLabel>{t("nav.barMore")}</MobileNavLabel>
            </Pressable>
          )}
        />
      </nav>
    </>
  )
}
