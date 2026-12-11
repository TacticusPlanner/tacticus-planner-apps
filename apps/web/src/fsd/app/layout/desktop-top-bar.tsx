import { useEffect, useRef, useState } from "react"
import { Search } from "lucide-react"
import { useTranslation } from "react-i18next"
import { CommandShortcut } from "@workspace/ui/components/command-shortcut"
import { Pressable } from "@workspace/ui/components/pressable"

import { LinkButton } from "@/features/player-data-sync"
import { isMacPlatform } from "@/shared/lib"
import { CommunityHeaderLinks } from "@/widgets/account-menu"

import { AuthControl } from "../providers/auth-control"
import { UserJotFeedbackButton } from "../providers/userjot-feedback-button"
import { AppLogo, AppLogoHomeLink, EnvironmentBadge } from "./app-logo"
import { DesktopNavigationDialog } from "./desktop-navigation-dialog"
import type { NavigationSearchSource } from "./navigation-search-analytics"
import { preloadNavigationPalette } from "./navigation-palette-lazy"
import type { NavItem } from "./nav-items"
import type { QuickActionsController } from "./quick-actions"

/** Slim global bar: app identity, navigation search (Ctrl/Cmd+K), community links, feedback, and the account/preferences menu. */
export function DesktopTopBar({
  getEntryPath,
  isAuthenticated,
  quickActions,
  visibleItems,
}: {
  getEntryPath: (item: NavItem) => string
  isAuthenticated: boolean
  quickActions: QuickActionsController
  visibleItems: NavItem[]
}) {
  const { t } = useTranslation()
  const [navigationOpen, setNavigationOpen] = useState(false)
  const [openedVia, setOpenedVia] = useState<NavigationSearchSource>("topBar")
  const launcherRef = useRef<HTMLButtonElement>(null)
  const shortcut = isMacPlatform() ? "⌘K" : "Ctrl+K"

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || (!event.metaKey && !event.ctrlKey)) return
      if (event.key === "k") {
        event.preventDefault()
        setOpenedVia("shortcut")
        setNavigationOpen((open) => !open)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  return (
    <div
      className="sticky top-0 z-30 flex h-(--desktop-top-bar-height) shrink-0 items-center gap-3 border-b bg-topbar px-2"
      data-testid="desktop-top-bar"
    >
      <AppLogoHomeLink
        className="flex min-w-0 shrink-0 items-center gap-2 rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        isAuthenticated={isAuthenticated}
      >
        <AppLogo className="size-10 shrink-0" />
        <span className="hidden truncate text-base font-semibold tracking-tight lg:inline">
          {t("app.name")}
        </span>
        <EnvironmentBadge />
      </AppLogoHomeLink>
      <div className="flex min-w-0 flex-1 justify-center">
        <Pressable
          aria-label={t("nav.search")}
          className="flex h-10 w-full max-w-xl min-w-0 items-center gap-2 rounded-md border bg-background px-3 text-sm text-muted-foreground hover:text-accent-foreground"
          data-testid="desktop-navigation-search"
          onClick={() => {
            setOpenedVia("topBar")
            setNavigationOpen(true)
          }}
          onFocus={preloadNavigationPalette}
          onPointerEnter={preloadNavigationPalette}
          ref={launcherRef}
        >
          <Search className="size-icon shrink-0" />
          <span className="min-w-0 flex-1 truncate text-left">
            {t("nav.search")}
          </span>
          <CommandShortcut className="hidden lg:inline">
            {shortcut}
          </CommandShortcut>
        </Pressable>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <LinkButton isAuthenticated={isAuthenticated} />
        <CommunityHeaderLinks />
        <div data-testid="desktop-feedback">
          <UserJotFeedbackButton />
        </div>
        <div data-testid="desktop-account-menu">
          <AuthControl />
        </div>
      </div>
      <DesktopNavigationDialog
        getEntryPath={getEntryPath}
        items={visibleItems}
        onOpenChange={setNavigationOpen}
        open={navigationOpen}
        openedVia={openedVia}
        quickActions={quickActions}
        returnFocusRef={launcherRef}
      />
    </div>
  )
}
