import { Suspense } from "react"
import { Outlet } from "react-router"

import { MobileBottomNav } from "./mobile-bottom-nav"
import { MobileHeader } from "./mobile-header"
import "./mobile-layout.css"
import type { NavItem } from "./nav-items"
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
  navItems,
  visibleItems,
  pageTitle,
  sectionTitle,
  quickActions,
}: {
  activeSection: NavItem | undefined
  isAuthenticated: boolean
  /** The full tree: the bottom bar shows the same four sections to a guest. */
  navItems: NavItem[]
  visibleItems: NavItem[]
  pageTitle: string | undefined
  /** The section's name: the header's page picker caption. */
  sectionTitle?: string
  quickActions: QuickActionsController
}) {
  useFocusPageHeadingOnNavigate()
  useScrollResetOnNavigate()

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <SkipLink />
      <MobileHeader
        activeSection={activeSection}
        isAuthenticated={isAuthenticated}
        pageTitle={pageTitle}
        sectionTitle={sectionTitle}
      />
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
      <MobileBottomNav
        isAuthenticated={isAuthenticated}
        items={navItems}
        menuItems={visibleItems}
        quickActions={quickActions}
      />
    </div>
  )
}
