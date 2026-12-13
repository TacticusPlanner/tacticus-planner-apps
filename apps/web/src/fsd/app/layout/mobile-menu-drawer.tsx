import { Suspense, useCallback, useEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { X } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@workspace/ui/components/drawer"

import { useLocation } from "react-router"

import { useNavigationSearchRequests } from "@/shared/lib"

import type { NavItem } from "./nav-items"
import {
  LazyNavigationPalette,
  preloadNavigationPalette,
} from "./navigation-palette-lazy"
import type { QuickActionsController } from "./quick-actions"
import { PAGE_HEADING_ID } from "./use-focus-page-heading"

// Matches vaul's exit transition (TRANSITIONS.DURATION = 0.5s).
const DRAWER_EXIT_MS = 500

/**
 * The phone's Menu: a full-height drawer with navigation search, the pages and the quick-action
 * chips. The bottom bar's round More button opens it; Home's search field opens it too
 * (`requestNavigationSearch`), with the search field focused. `trigger` gets whether the drawer is
 * open, so the trigger can show it.
 */
export function MobileMenuDrawer({
  items,
  onOpen,
  quickActions,
  trigger,
}: {
  items: NavItem[]
  /** Called when the drawer opens (the tap's analytics). */
  onOpen?: () => void
  quickActions: QuickActionsController
  trigger: (open: boolean) => ReactNode
}) {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  // Home's search field opens the drawer to type straight away; More opens it to browse.
  const [openedFromSearch, setOpenedFromSearch] = useState(false)
  useNavigationSearchRequests(
    useCallback(() => {
      setOpenedFromSearch(true)
      setMenuOpen(true)
    }, [])
  )
  // Home's search field is the first thing many phone users tap: load the list up front there, so
  // that tap focuses the field inside the gesture and iOS raises the keyboard.
  const onHome = useLocation().pathname === "/home"
  useEffect(() => {
    if (onHome) preloadNavigationPalette()
  }, [onHome])
  const flushTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Set when a drawer link closes the drawer: its close then hands focus to the page h1 (which
  // `useFocusPageHeadingOnNavigate` skips while the drawer holds focus), not back to the trigger.
  const focusHeadingOnClose = useRef(false)
  const closeForNavigation = () => {
    focusHeadingOnClose.current = true
    setMenuOpen(false)
  }
  useEffect(() => () => clearTimeout(flushTimer.current), [])

  return (
    <Drawer
      direction="bottom"
      onOpenChange={(open) => {
        if (open) {
          onOpen?.()
          setOpenedFromSearch(false)
        }
        setMenuOpen(open)
      }}
      open={menuOpen}
    >
      <DrawerTrigger asChild>{trigger(menuOpen)}</DrawerTrigger>
      <DrawerContent
        className="h-dvh max-h-dvh p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] before:inset-0 before:rounded-none"
        data-testid="mobile-menu"
        onCloseAutoFocus={(event) => {
          if (!focusHeadingOnClose.current) return
          focusHeadingOnClose.current = false
          event.preventDefault()
          document
            .getElementById(PAGE_HEADING_ID)
            ?.focus({ preventScroll: true })
        }}
      >
        {/* One line, so the list gets the height; the handle, a swipe and the X close it. */}
        <DrawerHeader className="flex-row items-center justify-between gap-2 border-b px-4 py-2 text-left">
          <DrawerTitle className="text-lg">{t("nav.menu")}</DrawerTitle>
          <DrawerDescription className="sr-only">
            {t("nav.navigationHint")}
          </DrawerDescription>
          <DrawerClose asChild>
            <Button aria-label={t("common.close")} size="icon" variant="ghost">
              <X aria-hidden="true" />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <Suspense fallback={null}>
          <LazyNavigationPalette
            actionsAsChips
            focusOnOpen={openedFromSearch}
            density="comfortable"
            getEntryPath={(item) => item.path}
            inputPlacement="bottom"
            items={items}
            onActionSelect={(id) => {
              if (!quickActions.select(id)) return
              // Dismiss the on-screen keyboard before the drawer hands off to the target overlay.
              if (document.activeElement instanceof HTMLElement) {
                document.activeElement.blur()
              }
              setMenuOpen(false)
              // Dispatch once the drawer's exit transition is done so its modal layer no longer
              // holds focus/pointer locks. vaul's onAnimationEnd does not fire for a parent-driven
              // close, so use its own exit duration as a bounded timer (works in hidden tabs).
              clearTimeout(flushTimer.current)
              flushTimer.current = setTimeout(
                quickActions.flush,
                DRAWER_EXIT_MS
              )
            }}
            onNavigate={closeForNavigation}
            openedVia={openedFromSearch ? "homeSearch" : "mobileMenu"}
            quickActions={quickActions}
          />
        </Suspense>
      </DrawerContent>
    </Drawer>
  )
}
