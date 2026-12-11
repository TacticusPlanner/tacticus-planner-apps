import { useLocation } from "react-router"
import { PanelLeftOpen } from "lucide-react"
import { useTranslation } from "react-i18next"
import { IconButton } from "@workspace/ui/components/icon-button"

import { findActiveChild } from "./find-active-child"
import { SectionPageSwitcher } from "./section-page-switcher"
import { subItemLabel } from "./nav-items"
import type { NavItem } from "./nav-items"
import { sectionShortcut } from "./section-shortcut"
import { PAGE_HEADING_ID } from "./use-focus-page-heading"

/**
 * Renders the title part of the desktop header's one slim row. The title is the active page's own
 * name (the child's label for a section with children, else the section's label) - the section
 * menu beside the page already names the section. Only while that menu is collapsed does the header
 * add a reopen button and a "{Section} / {Active child}" path in its place, whose section name
 * opens a list of the section's pages (SectionPageSwitcher).
 */
export function DesktopSectionHeader({
  item,
  onSectionExpandedChange,
  sectionExpanded = true,
  title,
}: {
  item: NavItem | undefined
  onSectionExpandedChange?: (expanded: boolean) => void
  sectionExpanded?: boolean
  title: string | undefined
}) {
  // Also declares the `dailies` namespace: Dailies' child labels live there instead of
  // `common.json` (see nav-items.ts), and `t()` needs it declared to type-check the union key.
  const { t } = useTranslation(["common", "dailies", "library", "gameUi"])
  const { pathname } = useLocation()

  if (!title) return <span />

  const children = item?.children
  const firstChild = children?.[0]
  if (!children || !firstChild) {
    return (
      <h1
        className="shrink-0 text-xl font-semibold tracking-tight outline-hidden"
        data-testid="section-header-title"
        id={PAGE_HEADING_ID}
        tabIndex={-1}
      >
        {title}
      </h1>
    )
  }

  const activeChild = findActiveChild(children, pathname) ?? firstChild
  const childLabel = subItemLabel(t, activeChild)
  const heading = (
    <h1
      className="shrink-0 text-xl font-semibold tracking-tight outline-hidden"
      data-testid="section-header-title"
      id={PAGE_HEADING_ID}
      tabIndex={-1}
    >
      {childLabel}
    </h1>
  )

  if (sectionExpanded) return heading

  const shortcut = sectionShortcut()
  const toggleLabel = t("nav.expandSection", { section: title })

  return (
    <div className="flex shrink-0 items-center gap-2">
      <IconButton
        className="-ml-2 text-muted-foreground"
        aria-expanded={false}
        aria-keyshortcuts={shortcut.aria}
        data-testid="desktop-section-toggle"
        label={toggleLabel}
        onClick={() => onSectionExpandedChange?.(true)}
        shortcut={shortcut.hint}
        size="icon-sm"
      >
        <PanelLeftOpen />
      </IconButton>
      <nav
        aria-label={t("nav.breadcrumb")}
        className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground"
        data-testid="section-header-breadcrumb"
      >
        <SectionPageSwitcher item={item} label={title} />
        <span aria-hidden="true" className="text-muted-foreground/60">
          /
        </span>
      </nav>
      {heading}
    </div>
  )
}
