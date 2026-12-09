import { useEffect, useRef } from "react"
import { useLocation, useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"

import { findActiveChild } from "./find-active-child"
import { useEventLiveSignals } from "./hse-live-context"
import { NavChildIcon } from "./nav-child-icon"
import { childrenOfActiveGroup } from "./nav-groups"
import { NavLiveDot } from "./nav-live-dot"
import { subItemLabel } from "./nav-items"
import type { NavItem } from "./nav-items"

/**
 * Renders the active top-level section's child pages as a routed tab row. Rendered by the mobile
 * header only - the desktop header shows a static breadcrumb and no picker, and desktop reaches
 * child pages through the sidebar flyout instead. Replaces each page's own previously-separate
 * `Tabs` block (`GoalsLayout`, `MyGameLayout`, `LibraryPage`, `GuildRegisteredView`,
 * `DailiesLayout`). Renders nothing for a section with no children (e.g. Home).
 */
export function SectionTabs({ item }: { item: NavItem }) {
  // Also declares the `dailies` namespace: Dailies' child labels/descriptions live there instead
  // of `common.json` (see nav-items.ts), and `t()` needs it declared to type-check the union key.
  const { t } = useTranslation(["common", "dailies", "library", "gameUi"])
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // Radix activates a trigger on mousedown and again on the focus that immediately follows it. While
  // react-router's transition is still in flight the second call still sees the tab as unselected,
  // so one click asks to navigate twice and pushes two identical history entries - a Back button
  // that needs two presses. A ref, not state: it is stable across renders, so the second call reads
  // the first call's target even though its own closure is a render behind.
  const navigatingTo = useRef<string | null>(null)
  useEffect(() => {
    navigatingTo.current = null
  }, [pathname])
  // Keeps the open page's tab in view when the row scrolls sideways (an event page sits past
  // All events, Master table and Tier list), without scrolling the page (LE audit 2, E2). A "Live"
  // badge that turns on after the page opens widens its tab, so the check runs again then (Quest
  // audit N3: the Quests tab's badge was cut off).
  const listRef = useRef<HTMLDivElement>(null)
  const live = useEventLiveSignals()
  useEffect(() => {
    const box = listRef.current
    const tab = box?.querySelector<HTMLElement>('[data-state="active"]')
    if (!box || !tab) return
    const boxRect = box.getBoundingClientRect()
    const tabRect = tab.getBoundingClientRect()
    if (tabRect.left < boxRect.left)
      box.scrollLeft -= boxRect.left - tabRect.left
    else if (tabRect.right > boxRect.right)
      box.scrollLeft += tabRect.right - boxRect.right
  }, [pathname, live])
  // A grouped section (Guild: Guild and Guild War) tabs only the active page's group.
  const children = item.children
    ? childrenOfActiveGroup(item.children, pathname)
    : undefined

  const firstChild = children?.[0]
  if (!children || !firstChild) return null

  const active = findActiveChild(children, pathname)?.path ?? firstChild.path

  return (
    <Tabs
      value={active}
      onValueChange={(value) => {
        if (value === pathname || navigatingTo.current === value) return
        navigatingTo.current = value
        void navigate(value)
      }}
    >
      {/* overflow-y-hidden avoids a spurious vertical scrollbar: overflow-x-auto alone forces
          overflow-y to also compute as 'auto' per the CSS overflow spec, which then clips and
          scrolls on any sub-pixel vertical overflow (e.g. the "line" variant's underline). */}
      <TabsList
        className="max-w-full justify-start overflow-x-auto overflow-y-hidden"
        data-testid="section-tabs"
        ref={listRef}
        variant="line"
      >
        {children.map((child) => (
          <TabsTrigger
            data-testid={`section-tab-${child.path.slice(1).replaceAll("/", "-")}`}
            key={child.path}
            // Covers the one activation Radix never reports: the tab is already the selected value
            // (the prefix match above keeps a nested route showing its parent tab), so
            // `onValueChange` does not fire and the tab is otherwise inert. Both guards are
            // load-bearing against a double navigation when a *different* tab is clicked: Radix
            // activates on mousedown, so `onValueChange` navigates before this handler runs, and
            // react-router's `startTransition` means the re-render may or may not have committed by
            // then - either the pathname already matches, or this tab is not yet `active`.
            onClick={() => {
              if (!child.isLandingPage) return
              if (active !== child.path || pathname === child.path) return
              void navigate(child.path)
            }}
            value={child.path}
          >
            <NavChildIcon child={child} />
            {subItemLabel(t, child)}
            <NavLiveDot item={child} />
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
