import { Link, useLocation } from "react-router"
import { PanelLeftClose } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"
import { NavTooltipBody } from "@/shared/ui"

import { findActiveChild } from "./find-active-child"
import { NavChildIcon } from "./nav-child-icon"
import { NavGroupLabel } from "./nav-group-label"
import { groupNavChildren } from "./nav-groups"
import { NavLiveDot } from "./nav-live-dot"
import { subItemDescription, subItemLabel } from "./nav-items"
import type { NavItem, NavSubItem } from "./nav-items"
import { sectionShortcut } from "./section-shortcut"

const LIST_ID = "desktop-section-navigation-list"

/**
 * Persistent menu of the active section's child pages: the section name, a collapse button, and
 * the child links. Collapsing removes the whole column (the page header then shows the reopen
 * button and a breadcrumb whose section name lists the pages - see DesktopSectionHeader), so its
 * links also leave the tab order.
 */
export function DesktopSectionNavigation({
  expanded,
  item,
  onExpandedChange,
}: {
  expanded: boolean
  item: NavItem
  onExpandedChange: (expanded: boolean) => void
}) {
  // Also declares the `dailies` namespace: Dailies' child labels live there instead of
  // `common.json` (see nav-items.ts), and `t()` needs it declared to type-check the union key.
  const { t } = useTranslation(["common", "dailies", "library", "gameUi"])
  const { pathname } = useLocation()

  const label = t(item.labelKey)
  const shortcut = sectionShortcut()
  const toggleLabel = t("nav.collapseSection", { section: label })
  // The most specific match only, so a landing child at the section root is not also current.
  const activePath = findActiveChild(item.children, pathname)?.path

  const renderChild = (child: NavSubItem) => {
    const isActive = child.path === activePath

    return (
      <li key={child.path}>
        {/* Named and explained like the rail's entries. */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center rounded-md px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-accent font-medium text-accent-foreground shadow-[inset_3px_0_0_0_var(--accent-foreground)]"
                  : "text-muted-foreground hover:bg-accent/25 hover:text-foreground"
              )}
              to={child.path}
            >
              <NavChildIcon child={child} className="mr-2" />
              <span className="min-w-0 wrap-break-word">
                {subItemLabel(t, child)}
              </span>
              <NavLiveDot item={child} />
            </Link>
          </TooltipTrigger>
          <TooltipContent align="center" side="right">
            <NavTooltipBody
              description={subItemDescription(t, child)}
              title={subItemLabel(t, child)}
            />
          </TooltipContent>
        </Tooltip>
      </li>
    )
  }

  // The column animates its width like the main rail (200ms linear, none for reduced motion). It
  // stays mounted so it can slide closed: `inert` and (after the transition) `invisible` take the
  // links out of the tab order and the accessibility tree, and the test id / toggle id move to the
  // expanded panel only, so the tour and focus handoff target the reopen button while collapsed.
  return (
    <div
      aria-hidden={!expanded}
      className={cn(
        "sticky top-(--desktop-top-bar-height) h-[calc(100svh-var(--desktop-top-bar-height))] shrink-0 self-start overflow-hidden transition-[width,visibility] duration-200 ease-linear motion-reduce:transition-none",
        expanded ? "w-52" : "invisible w-0"
      )}
      data-testid="desktop-section-column"
      inert={!expanded}
    >
      <nav
        aria-label={t("nav.sectionNavigation", { section: label })}
        className="flex h-full w-52 flex-col overflow-y-auto border-r bg-section-menu"
        data-testid={expanded ? "desktop-section-navigation" : undefined}
      >
        {/* As tall as the page header's row (h-12) so the section name and the page title share a
          vertical center; the whole row is the collapse button, with its icon at the right. */}
        <div className="flex h-12 shrink-0 items-center px-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                aria-controls={LIST_ID}
                aria-expanded={expanded}
                aria-keyshortcuts={shortcut.aria}
                aria-label={toggleLabel}
                className="h-8 w-full justify-between px-2"
                data-testid={expanded ? "desktop-section-toggle" : undefined}
                onClick={() => onExpandedChange(false)}
                variant="ghost"
              >
                <span className="truncate text-sm font-semibold">{label}</span>
                <PanelLeftClose className="text-muted-foreground" />
              </Button>
            </TooltipTrigger>
            {/* The key hint lives here, not on the row, so a long section name keeps its room. */}
            <TooltipContent align="center" side="right">
              <NavTooltipBody
                description={t("nav.collapseSectionDescription")}
                shortcut={shortcut.hint}
                title={toggleLabel}
              />
            </TooltipContent>
          </Tooltip>
        </div>
        <ul className="flex flex-col gap-0.5 px-2 pb-2" id={LIST_ID}>
          {groupNavChildren(item.children ?? []).map((group, index) =>
            group.labelKey ? (
              <li className="not-first:pt-2" key={group.labelKey}>
                <NavGroupLabel
                  id={`${LIST_ID}-group-${index}`}
                  labelKey={group.labelKey}
                />
                <ul
                  aria-labelledby={`${LIST_ID}-group-${index}`}
                  className="flex flex-col gap-0.5"
                >
                  {group.children.map(renderChild)}
                </ul>
              </li>
            ) : (
              group.children.map(renderChild)
            )
          )}
        </ul>
      </nav>
    </div>
  )
}
