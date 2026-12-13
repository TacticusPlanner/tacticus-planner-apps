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
      onClick={onTap}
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
