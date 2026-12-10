import { Menu } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import { PageTourButton } from "@/shared/tour"
import { PageHeaderSettingsSlot } from "@/shared/ui"

import { AuthControl } from "../providers/auth-control"
import { AppLogo, AppLogoHomeLink, EnvironmentBadge } from "./app-logo"
import { MobileGuestSettings, MobileGuestSignIn } from "./mobile-header"
import { MobileMenuDrawer } from "./mobile-menu-drawer"
import { useMobileNavTap } from "./mobile-nav-analytics"
import { MobilePagePicker } from "./mobile-page-picker"
import type { NavItem } from "./nav-items"
import { preloadNavigationPalette } from "./navigation-palette-lazy"
import type { QuickActionsController } from "./quick-actions"
import { SectionActions } from "./section-actions"
import { SectionTabs } from "./section-tabs"
import { PAGE_HEADING_ID } from "./use-focus-page-heading"

/**
 * The V2 phone header (VITE_MOBILE_NAV_V2): one 4rem row with the Menu button at its left, then
 * the page picker (section name over page name) on a section with pages, or the logo, title and
 * Beta badge on Home. Guests keep the logo everywhere. The section tab row under it shows only on a
 * page without its own top-level tabs (mobile-layout.css), so a page never stacks two tab rows.
 */
export function MobileHeaderV2({
  activeSection,
  isAuthenticated,
  items,
  pageTitle,
  quickActions,
  sectionTitle,
}: {
  activeSection: NavItem | undefined
  isAuthenticated: boolean
  items: NavItem[]
  pageTitle: string | undefined
  quickActions: QuickActionsController
  sectionTitle: string | undefined
}) {
  const { t } = useTranslation()
  const tap = useMobileNavTap("v2")
  const title = pageTitle ?? t("app.name")
  const pickerSection =
    activeSection?.children && activeSection.children.length > 0
      ? activeSection
      : undefined
  const showLogo = !isAuthenticated || !pickerSection

  return (
    <header
      className="sticky top-0 z-40 border-b bg-topbar pt-[env(safe-area-inset-top)]"
      data-mobile-nav-v2=""
      data-slot="mobile-header"
      data-testid="mobile-header"
    >
      <div className="flex h-16 items-center gap-2 pr-4 pl-2">
        <MobileMenuDrawer
          items={items}
          onOpen={() => tap("menu")}
          quickActions={quickActions}
          trigger={() => (
            <Button
              aria-label={t("nav.menu")}
              className="shrink-0"
              data-testid="mobile-menu-trigger"
              onFocus={preloadNavigationPalette}
              onPointerEnter={preloadNavigationPalette}
              onTouchStart={preloadNavigationPalette}
              size="icon-lg"
              variant="ghost"
            >
              <Menu aria-hidden="true" className="size-icon-md" />
            </Button>
          )}
        />
        {showLogo ? (
          <AppLogoHomeLink
            className="shrink-0 rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            isAuthenticated={isAuthenticated}
          >
            <AppLogo className="size-9" />
          </AppLogoHomeLink>
        ) : null}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {pickerSection ? (
            <MobilePagePicker
              onOpen={() => tap("pagePicker")}
              section={pickerSection}
              sectionLabel={sectionTitle ?? title}
              title={title}
            />
          ) : (
            <>
              <h1
                className="truncate text-xl font-semibold tracking-tight outline-hidden"
                id={PAGE_HEADING_ID}
                tabIndex={-1}
              >
                {title}
              </h1>
              <EnvironmentBadge />
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <SectionActions item={activeSection} />
          <PageHeaderSettingsSlot />
          <PageTourButton iconOnly />
          {!isAuthenticated ? (
            <>
              <MobileGuestSignIn />
              <MobileGuestSettings />
            </>
          ) : (
            <AuthControl />
          )}
        </div>
      </div>
      {pickerSection ? (
        <div className="border-t px-4 py-1.5" data-slot="mobile-section-tabs">
          <SectionTabs item={pickerSection} />
        </div>
      ) : null}
    </header>
  )
}
