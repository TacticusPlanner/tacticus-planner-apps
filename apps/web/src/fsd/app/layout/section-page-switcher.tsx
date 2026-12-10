import { Link, useLocation } from "react-router"
import { Check, ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"

import { findActiveChild } from "./find-active-child"
import { NavChildIcon } from "./nav-child-icon"
import { groupNavChildren } from "./nav-groups"
import { NavLiveDot } from "./nav-live-dot"
import { subItemLabel } from "./nav-items"
import type { NavItem, NavSubItem } from "./nav-items"

/**
 * The collapsed section menu's stand-in: the breadcrumb's section name opens a list of the
 * section's pages (grouped like the menu, the current one checked), so a sibling page is one click
 * away without reopening the menu.
 */
export function SectionPageSwitcher({
  item,
  label,
}: {
  item: NavItem
  label: string
}) {
  // Also declares the `dailies` namespace: Dailies' child labels live there instead of
  // `common.json` (see nav-items.ts), and `t()` needs it declared to type-check the union key.
  const { t } = useTranslation(["common", "dailies", "library", "gameUi"])
  const { pathname } = useLocation()
  const children = item.children ?? []
  const activePath = findActiveChild(children, pathname)?.path

  const renderChild = (child: NavSubItem) => {
    const isActive = child.path === activePath
    return (
      <DropdownMenuItem asChild key={child.path}>
        <Link
          aria-current={isActive ? "page" : undefined}
          className={cn(isActive && "font-medium")}
          data-testid={`section-page-${child.path}`}
          to={child.path}
        >
          <NavChildIcon child={child} />
          <span className="min-w-0 flex-1">{subItemLabel(t, child)}</span>
          <NavLiveDot item={child} />
          {isActive ? (
            <Check aria-hidden="true" className="size-icon-sm" />
          ) : null}
        </Link>
      </DropdownMenuItem>
    )
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={t("nav.sectionNavigation", { section: label })}
        className="-mx-1 flex items-center gap-1 rounded-md px-1 py-0.5 outline-hidden hover:bg-accent/25 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:bg-accent/25 data-[state=open]:text-foreground"
        data-testid="section-page-switcher"
      >
        {/* The rail's own glyph, not the section's game art, so the path matches the rail. */}
        <item.icon aria-hidden="true" className="size-icon-sm" />
        {label}
        <ChevronDown aria-hidden="true" className="size-icon-sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        {groupNavChildren(children).map((group, index) =>
          group.labelKey ? (
            <DropdownMenuGroup key={group.labelKey}>
              {index > 0 ? <DropdownMenuSeparator /> : null}
              <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                {t(group.labelKey)}
              </DropdownMenuLabel>
              {group.children.map(renderChild)}
            </DropdownMenuGroup>
          ) : (
            group.children.map(renderChild)
          )
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
