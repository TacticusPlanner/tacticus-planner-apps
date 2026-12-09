import { useCallback, useEffect, useRef } from "react"
import { useLocation, useNavigate, useParams } from "react-router"

import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { IN_PAGE_NAVIGATION } from "@/shared/lib"

import { LEGENDARY_EVENT_TABS } from "../../model/legendary-event/legendary-event-page.view-model"
import type { LegendaryEventTab } from "../../model/legendary-event/legendary-event-page.view-model"
import { progressHeadingId } from "../../model/legendary-event/progress/progress-heading"
import type { LaneSelection } from "../../model/legendary-event/use-lane-selection"

/** How long a jump waits for its section to render (a tab's reads can still be loading). */
const JUMP_TIMEOUT_MS = 8000

const isTab = (value: string | undefined): value is LegendaryEventTab =>
  (LEGENDARY_EVENT_TABS as readonly (string | undefined)[]).includes(value)

/**
 * The page's tab, held in the path's last segment (`/legendary-events/:eventId/teams`; each
 * switch is a history entry; the bare event path shows the default tab), and the jumps between tabs, each scrolled
 * into view once its section has rendered: the lane summary's jump to a lane's progress grid, a
 * token section's jump to a lane's Teams section or team card, and View full plan. A jump also shows its lane. An unknown
 * segment shows the default tab, which is the run tab while the event is active, else Overview.
 * The query string (lane selection and the like) is kept across tab switches.
 */
export function useLaneJump(
  defaultTab: LegendaryEventTab,
  lanes: Pick<LaneSelection, "shown" | "reveal">
) {
  const { eventId, tab: tabParam } = useParams()
  const { search } = useLocation()
  const navigate = useNavigate()
  const selectedTab: LegendaryEventTab = isTab(tabParam) ? tabParam : defaultTab
  // A tab switch is a history entry, so Back returns to the previous tab (feedback Dec 9: Back on
  // a phone left the event); in-page, so the shell keeps the scroll. Re-showing the tab in the URL
  // (a jump within it) replaces, so it adds no entry. A switch still in flight is not asked for
  // again: a Radix tab fires twice for one press (mousedown, then focus), and the router would let
  // the second navigation take over the first's push.
  const requestedTab = useRef(tabParam)
  useEffect(() => {
    requestedTab.current = tabParam
  }, [tabParam])
  const show = useCallback(
    (tab: LegendaryEventTab) => {
      const pending = requestedTab.current !== tabParam
      if (pending && tab === requestedTab.current) return
      requestedTab.current = tab
      void navigate(
        { pathname: `/legendary-events/${eventId ?? ""}/${tab}`, search },
        tab === tabParam
          ? { replace: true, state: IN_PAGE_NAVIGATION }
          : { state: IN_PAGE_NAVIGATION }
      )
    },
    [eventId, navigate, search, tabParam]
  )

  const { reveal } = lanes

  // The section a jump asked to show; consumed by the effect below once it has rendered. A ref,
  // not state: it drives a DOM scroll, never a render.
  const jumpTarget = useRef<{
    tab: LegendaryEventTab
    find: () => Element | null
    /** When it was asked for: a section that has not rendered by then is never scrolled to. */
    at: number
  } | null>(null)
  const jump = useCallback(
    (
      tab: LegendaryEventTab,
      find: () => Element | null,
      lane?: LegendaryEventLaneId
    ) => {
      jumpTarget.current = { tab, find, at: Date.now() }
      if (lane) reveal(lane)
      show(tab)
    },
    [reveal, show]
  )

  const selectTab = useCallback(
    (tab: LegendaryEventTab) => {
      // Picking a tab cancels a jump still waiting for its section.
      jumpTarget.current = null
      show(tab)
    },
    [show]
  )
  const jumpToLane = useCallback(
    (lane: LegendaryEventLaneId) =>
      // The heading carries the sticky-strip offset as scroll-margin (see progress-parts.tsx).
      jump(
        "progress",
        () => document.getElementById(progressHeadingId(lane)),
        lane
      ),
    [jump]
  )
  const openTeams = useCallback(
    (lane: LegendaryEventLaneId, teamId?: string) =>
      jump(
        "teams",
        () =>
          (teamId
            ? document.querySelector(
                `[data-testid="legendary-event-team-card"][data-team="${CSS.escape(teamId)}"]`
              )
            : null) ??
          document.querySelector(
            `[data-testid="legendary-event-teams"][data-lane="${lane}"]`
          ),
        lane
      ),
    [jump]
  )
  const viewPlan = useCallback(
    () =>
      jump("plan", () =>
        document.querySelector('[data-testid="legendary-event-token-plan"]')
      ),
    [jump]
  )
  // Every render: a jump's section can appear with its tab or its lane.
  useEffect(() => {
    const target = jumpTarget.current
    if (!target || target.tab !== selectedTab) return
    // A section that never renders (no progress grid, say) must not scroll the page later.
    if (Date.now() - target.at > JUMP_TIMEOUT_MS) {
      jumpTarget.current = null
      return
    }
    const element = target.find()
    if (!element) return
    jumpTarget.current = null
    element.scrollIntoView({ block: "start" })
  })
  return {
    selectedTab,
    selectTab,
    jumpToLane,
    openTeams,
    viewPlan,
  }
}
