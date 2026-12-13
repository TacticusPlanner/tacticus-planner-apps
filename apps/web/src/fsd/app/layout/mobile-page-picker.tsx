import { useRef, useState } from "react"
import { Link, useLocation } from "react-router"
import { Check, ChevronDown, X } from "lucide-react"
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
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import { appEnvironment } from "@/shared/config"
import { EnvironmentBadge } from "./app-logo"
import { findActiveChild } from "./find-active-child"
import { NavChildIcon } from "./nav-child-icon"
import { groupNavChildren } from "./nav-groups"
import { NavLiveDot } from "./nav-live-dot"
import { subItemLabel } from "./nav-items"
import type { NavItem, NavSubItem } from "./nav-items"
import { PAGE_HEADING_ID } from "./use-focus-page-heading"

/**
 * The phone header's title: the section's name over the page's name, with a chevron. Once the page
 * scrolls, the header (`group/mobile-header`, `data-scrolled`) drops the section line and the page
 * name shrinks to fit its 3rem row. Tapping it opens a bottom sheet of the section's pages (grouped like the menu, the current one checked), the
 * phone twin of the desktop header's section page switcher. The h1 stays the page name only; the
 * button that opens the sheet is laid over the whole title block.
 */
export function MobilePagePicker({
  onOpen,
  section,
  sectionLabel,
  title,
}: {
  onOpen?: () => void
  section: NavItem
  sectionLabel: string
  title: string
}) {
  // Also declares the `dailies` namespace: Dailies' child labels live there instead of
  // `common.json` (see nav-items.ts), and `t()` needs it declared to type-check the union key.
  const { t } = useTranslation(["common", "dailies", "library", "gameUi"])
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  // Set when a page link closes the sheet: focus then goes to the new page's h1, not the trigger.
  const focusHeadingOnClose = useRef(false)
  const children = section.children ?? []
  const activePath = findActiveChild(children, pathname)?.path

  const renderChild = (child: NavSubItem) => {
    const isActive = child.path === activePath
    // Only the data-driven pages (Legendary Events) carry a short description worth listing: their
    // dates. The static pages' descriptions are page blurbs.
    const detail = "descriptionKey" in child ? undefined : child.description
    return (
      <li key={child.path}>
        <Link
          aria-current={isActive ? "page" : undefined}
          className={cn(
            "flex min-h-12 items-center gap-3 rounded-md px-3 py-2 text-base outline-hidden hover:bg-accent/25 focus-visible:ring-2 focus-visible:ring-ring",
            isActive && "bg-accent/25 font-medium"
          )}
          data-testid={`page-picker-${child.path}`}
          onClick={() => {
            focusHeadingOnClose.current = true
            setOpen(false)
          }}
          to={child.path}
        >
          <NavChildIcon child={child} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">{subItemLabel(t, child)}</span>
            {detail ? (
              <span className="truncate text-xs font-normal text-muted-foreground">
                {detail}
              </span>
            ) : null}
          </span>
          <NavLiveDot item={child} />
          {isActive ? (
            <Check aria-hidden="true" className="size-icon shrink-0" />
          ) : null}
        </Link>
      </li>
    )
  }

  return (
    <Drawer
      direction="bottom"
      onOpenChange={(next) => {
        if (next) onOpen?.()
        setOpen(next)
      }}
      open={open}
    >
      <div className="relative flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground group-data-scrolled/mobile-header:hidden">
          <span className="truncate" data-testid="mobile-header-section">
            {sectionLabel}
          </span>
          {/* Without the logo there is nowhere else for the team-facing marker; Beta stays on Home. */}
          {appEnvironment === "staging" ? (
            <EnvironmentBadge className="h-4" />
          ) : null}
        </span>
        <span className="flex min-w-0 items-center gap-1">
          <h1
            className="truncate text-xl/7 font-semibold tracking-tight outline-hidden group-data-scrolled/mobile-header:text-base"
            id={PAGE_HEADING_ID}
            tabIndex={-1}
          >
            {title}
          </h1>
          <ChevronDown
            aria-hidden="true"
            className="size-icon-sm shrink-0 text-muted-foreground"
          />
        </span>
        <DrawerTrigger asChild>
          <Pressable
            aria-label={t("nav.sectionNavigation", { section: sectionLabel })}
            className="absolute -inset-x-1.5 -inset-y-1 rounded-md"
            data-testid="mobile-page-picker-trigger"
          />
        </DrawerTrigger>
      </div>
      <DrawerContent
        className="max-h-[85dvh] pb-[env(safe-area-inset-bottom)]"
        data-testid="mobile-page-picker"
        onCloseAutoFocus={(event) => {
          if (!focusHeadingOnClose.current) return
          focusHeadingOnClose.current = false
          event.preventDefault()
          document
            .getElementById(PAGE_HEADING_ID)
            ?.focus({ preventScroll: true })
        }}
      >
        <DrawerHeader className="flex-row items-center justify-between gap-2 border-b px-4 py-2 text-left">
          <DrawerTitle className="text-lg">{sectionLabel}</DrawerTitle>
          <DrawerDescription className="sr-only">
            {t("nav.pagePickerHint", { section: sectionLabel })}
          </DrawerDescription>
          <DrawerClose asChild>
            <Button aria-label={t("common.close")} size="icon" variant="ghost">
              <X aria-hidden="true" />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <nav
          aria-label={t("nav.sectionNavigation", { section: sectionLabel })}
          className="flex flex-col gap-1 overflow-y-auto p-2"
        >
          {groupNavChildren(children).map((group, index) => (
            <div
              className={cn(index > 0 && group.labelKey && "border-t pt-1")}
              key={group.labelKey ?? `group-${index}`}
            >
              {group.labelKey ? (
                <h2 className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">
                  {t(group.labelKey)}
                </h2>
              ) : null}
              <ul className="flex flex-col gap-0.5">
                {group.children.map(renderChild)}
              </ul>
            </div>
          ))}
        </nav>
      </DrawerContent>
    </Drawer>
  )
}
