import { Suspense, useEffect, useRef } from "react"
import { Outlet } from "react-router"
import { PageTourButton } from "@/shared/tour"
import { PageHeader, PageHeaderSettingsSlot } from "@/shared/ui"

import { DesktopRail } from "./desktop-rail"
import { DesktopSectionHeader } from "./desktop-section-header"
import { DesktopSectionNavigation } from "./desktop-section-navigation"
import { DesktopTopBar } from "./desktop-top-bar"
import type { NavItem } from "./nav-items"
import type { QuickActionsController } from "./quick-actions"
import { RouteLoadingFill } from "./route-loading-fill"
import { SectionActions } from "./section-actions"
import { SkipLink } from "./skip-link"
import {
  useFocusPageHeadingOnNavigate,
  useScrollResetOnNavigate,
} from "./use-focus-page-heading"

export function DesktopShell({
  activeSection,
  isAuthenticated = false,
  visibleItems,
  pageDescription,
  sectionTitle,
  onCreateGoal,
  getEntryPath,
  quickActions,
  sectionExpanded,
  onSectionExpandedChange,
}: {
  activeSection: NavItem | undefined
  isAuthenticated?: boolean
  visibleItems: NavItem[]
  pageDescription: string | undefined
  sectionTitle: string | undefined
  onCreateGoal: () => void
  getEntryPath: (item: NavItem) => string
  quickActions: QuickActionsController
  // The section menu's presentation is owned by the caller (above the desktop/mobile branch) so it
  // survives navigation and breakpoint changes. The main rail has no collapsed state.
  sectionExpanded: boolean
  onSectionExpandedChange: (expanded: boolean) => void
}) {
  useFocusPageHeadingOnNavigate()
  useScrollResetOnNavigate()

  // The expand and collapse buttons are different elements (panel vs. page header), so hand
  // focus to whichever one replaces the clicked button.
  const moveFocusToToggle = useRef(false)
  const changeSectionExpanded = (expanded: boolean, moveFocus = true) => {
    moveFocusToToggle.current = moveFocus
    onSectionExpandedChange(expanded)
  }
  useEffect(() => {
    if (!moveFocusToToggle.current) return
    moveFocusToToggle.current = false
    document
      .querySelector<HTMLElement>('[data-testid="desktop-section-toggle"]')
      ?.focus()
  }, [sectionExpanded])

  // Ctrl/Cmd+B toggles the section menu (the main rail never collapses). It acts only on pages whose
  // section has a menu, and only hands focus to the toggle when focus was inside the hiding panel.
  const hasSectionMenu = Boolean(activeSection?.children?.length)
  useEffect(() => {
    if (!hasSectionMenu) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || (!event.metaKey && !event.ctrlKey)) return
      if (event.key.toLowerCase() !== "b") return

      event.preventDefault()
      const panel = document.querySelector(
        '[data-testid="desktop-section-navigation"]'
      )
      changeSectionExpanded(
        !sectionExpanded,
        Boolean(panel?.contains(document.activeElement))
      )
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  })

  return (
    <div className="flex min-h-svh flex-col">
      <SkipLink />
      <DesktopTopBar
        getEntryPath={getEntryPath}
        isAuthenticated={isAuthenticated}
        quickActions={quickActions}
        visibleItems={visibleItems}
      />
      <div className="flex min-h-0 flex-1">
        <DesktopRail
          getEntryPath={getEntryPath}
          isAuthenticated={isAuthenticated}
          onCreateGoal={onCreateGoal}
          visibleItems={visibleItems}
        />
        {/* A plain div, not a <main>, so the section menu stays outside the page's main landmark. */}
        <div
          className="relative flex w-full min-w-0 flex-1 flex-col bg-background"
          data-slot="sidebar-inset"
        >
          <div className="flex min-h-0 flex-1">
            {activeSection?.children && activeSection.children.length > 0 ? (
              <DesktopSectionNavigation
                expanded={sectionExpanded}
                item={activeSection}
                onExpandedChange={changeSectionExpanded}
              />
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col">
              <PageHeader
                description={pageDescription}
                help={
                  <>
                    {/* Renders only on a page that registered its own tour - the app-wide navigation
                      tour lives on the sidebar footer's persistent "Show me around" button. */}
                    <PageTourButton className="shrink-0" />
                  </>
                }
                settings={
                  <>
                    {/* The section's own Settings (Legendary Events), at the header's right end. */}
                    <SectionActions item={activeSection} />
                    <PageHeaderSettingsSlot />
                  </>
                }
                title={
                  <DesktopSectionHeader
                    item={activeSection}
                    onSectionExpandedChange={changeSectionExpanded}
                    sectionExpanded={sectionExpanded}
                    title={sectionTitle}
                  />
                }
              />
              <main
                className="flex flex-1 flex-col outline-hidden"
                id="main"
                tabIndex={-1}
              >
                <Suspense fallback={<RouteLoadingFill />}>
                  <Outlet />
                </Suspense>
              </main>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
