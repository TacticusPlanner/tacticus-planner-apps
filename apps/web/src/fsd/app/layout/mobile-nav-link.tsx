import type { MouseEvent } from "react"
import { Link } from "react-router"
import type { LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import { matchesNavPath } from "./find-active-child"
import {
  MOBILE_NAV_SLOT_CLASS,
  MobileNavIcon,
  MobileNavLabel,
} from "./mobile-nav-slot"
import { NavLiveDot } from "./nav-live-dot"
import type { NavItem } from "./nav-items"
import { scrollPageToTop } from "./scroll-page-to-top"

/** A page scrolled no further than this still looks like it is at its top. */
const AT_TOP_PX = 8

/**
 * One section's slot on the phone's bottom bar. A tap on the section already open works like a phone
 * tab bar: it scrolls the page back to its top, and from the top of another page of the section it
 * opens the section's first page. At the top of that first page there is nothing left to do.
 */
export function MobileNavLink({
  icon,
  item,
  label,
  onTap,
  pathname,
  to,
}: {
  /** Replaces the section's own glyph (the bar's Trophy for Legendary Events). */
  icon?: LucideIcon
  item: NavItem
  /** Replaces the section's name with a shorter bar label. */
  label?: string
  onTap?: () => void
  pathname: string
  /** Opens this instead of the section's own path (the live Legendary Event). */
  to?: string
}) {
  // Also declares the `dailies` namespace: Dailies' child labels/descriptions live there instead
  // of `common.json` (see nav-items.ts), and `t()` needs it declared to type-check the union key.
  const { t } = useTranslation(["common", "dailies", "library", "gameUi"])
  const isCurrent = pathname === item.path
  const isActive = matchesNavPath(pathname, item.path)
  const Icon = icon ?? item.icon
  // Where the slot ends up: a section's bare path redirects to its first child.
  const firstPage = to ?? item.children?.[0]?.path ?? item.path

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onTap?.()
    if (!isActive) return
    // Opening the link in a new tab or window stays the browser's.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    // The address changes before the page does: while another section loads, this one is still on
    // screen, and the tap goes back to it instead.
    if (window.location.pathname !== pathname) return
    if (window.scrollY > AT_TOP_PX) {
      event.preventDefault()
      scrollPageToTop()
    } else if (pathname === firstPage && !window.location.search) {
      // Following the link would only add the same page to the history again. With a query (Goals
      // of one project), it opens the plain page.
      event.preventDefault()
    }
  }

  return (
    <Link
      aria-current={isCurrent ? "page" : undefined}
      className={cn(
        MOBILE_NAV_SLOT_CLASS,
        "transition-colors",
        isActive
          ? "font-semibold text-primary"
          : "font-medium text-muted-foreground hover:text-foreground"
      )}
      data-testid={`mobile-nav-${item.path.slice(1)}`}
      onClick={handleClick}
      to={to ?? item.path}
    >
      <MobileNavIcon>
        <span className="relative flex">
          <Icon className="size-icon" strokeWidth={isActive ? 2.5 : 2} />
          <NavLiveDot corner item={item} />
        </span>
      </MobileNavIcon>
      <MobileNavLabel>{label ?? t(item.labelKey)}</MobileNavLabel>
    </Link>
  )
}
