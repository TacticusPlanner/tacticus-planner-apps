import { startTransition, useEffect, useId, useOptimistic, useRef } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Tabs } from "@workspace/ui/components/tabs"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { cn } from "@workspace/ui/lib/utils"

import { LEGENDARY_EVENT_LANE_IDS } from "@/entities/legendary-event"
import type {
  LegendaryEventLaneId,
  LegendaryEventLifecycle,
} from "@/entities/legendary-event"
import {
  FILTER_CHIP_CLASS_NAME,
  PageTabsList,
  PageTabsTrigger,
  ToolbarField,
} from "@/shared/ui"

import { LEGENDARY_EVENT_TABS } from "../../model/legendary-event/legendary-event-page.view-model"
import type { LegendaryEventTab } from "../../model/legendary-event/legendary-event-page.view-model"
import type { LaneSelection } from "../../model/legendary-event/use-lane-selection"
import {
  LE_LANES_HEIGHT_VAR,
  LE_TABS_HEIGHT_VAR,
  useStickyHeightVar,
} from "./use-sticky-height-var"

/** The run tab's name: Current run while the event is active, Next run before it, Last run once
 *  it is archived. */
const RUN_TAB_LABEL = {
  active: "tabs.run.current",
  upcoming: "tabs.run.next",
  archived: "tabs.run.last",
} as const

/** The Overview / Teams / Plan / run strip (design D3): left-aligned underline tabs (ui-style-guide
 *  rule 4). It scrolls sideways when it does not fit,
 *  and on mobile it sticks under the app header, so a tab can be switched from anywhere on the
 *  page. `actions` sit at the strip's end (on phones, the plan button and "…" menu, so the first
 *  screen isn't a row of its own: LE audit 4, R1). Its height is published for the strips that
 *  stick under it (E3). */
export function LegendaryEventTabs({
  selectedTab,
  onSelectTab,
  lifecycle,
  isMobile,
  actions,
}: {
  selectedTab: LegendaryEventTab
  onSelectTab: (tab: LegendaryEventTab) => void
  lifecycle: LegendaryEventLifecycle["state"]
  isMobile: boolean
  actions?: ReactNode
}) {
  const { t } = useTranslation("legendaryEvents")
  // The strip shows the picked tab at once; the tab's content renders in a transition, so a tap
  // repaints before a heavy tab (Plan's upgrade impact, say) has rendered (web vitals plan item 7).
  const [shownTab, showTab] = useOptimistic(selectedTab)
  const scroller = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  useStickyHeightVar(strip, LE_TABS_HEIGHT_VAR, isMobile)
  // Keeps the selected tab in view when the strip is scrolled sideways, without scrolling the
  // page; again whenever the strip's size changes (web fonts landing, a rotation).
  useEffect(() => {
    const box = scroller.current
    const active = box?.querySelector<HTMLElement>(
      `[data-testid="legendary-event-tab-${shownTab}"]`
    )
    if (!box || !active) return
    const reveal = () => {
      const boxRect = box.getBoundingClientRect()
      const tabRect = active.getBoundingClientRect()
      if (tabRect.left < boxRect.left)
        box.scrollLeft -= boxRect.left - tabRect.left
      else if (tabRect.right > boxRect.right)
        box.scrollLeft += tabRect.right - boxRect.right
    }
    reveal()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(reveal)
    observer.observe(box.firstElementChild ?? box)
    return () => observer.disconnect()
  }, [shownTab])
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2 bg-background",
        isMobile && "sticky top-(--mobile-sticky-top) z-20 -mx-4 px-4 py-1"
      )}
      data-sticky={isMobile ? "true" : undefined}
      data-testid="legendary-event-tabs"
      ref={strip}
    >
      <Tabs
        className="min-w-0 flex-1"
        onValueChange={(value) =>
          startTransition(() => {
            showTab(value as LegendaryEventTab)
            onSelectTab(value as LegendaryEventTab)
          })
        }
        value={shownTab}
      >
        <PageTabsList
          aria-label={t("tabs.label")}
          data-testid="legendary-event-tab-list"
          scrollRef={scroller}
        >
          {LEGENDARY_EVENT_TABS.map((tab) => (
            <PageTabsTrigger
              data-testid={`legendary-event-tab-${tab}`}
              key={tab}
              value={tab}
            >
              {tab === "run" ? t(RUN_TAB_LABEL[lifecycle]) : t(`tabs.${tab}`)}
            </PageTabsTrigger>
          ))}
        </PageTabsList>
      </Tabs>
      {actions === undefined ? null : <div className="shrink-0">{actions}</div>}
    </div>
  )
}

/** The phone lane picker's "All" value. */
const ALL = "all"

/**
 * The page's lane selection (spec: one lane selection): the shared segmented style (outline
 * `ToggleGroup`, joined items, as `SegmentedControl`) above the lane blocks.
 * Desktop: a "Lanes" row of filter chips, one per lane, checked while it shows, any one to three
 * at once (the last pressed lane stays). Mobile: one lane at a time, as a segmented single choice that sticks under the tab
 * strip.
 */
export function LaneSelector({
  lanes,
  isMobile,
  all,
}: {
  lanes: LaneSelection
  isMobile: boolean
  /** Phones only: an "All" choice after the lanes (the Leaderboards tab's cross-lane list,
   *  feedback Dec 9), kept by the caller. */
  all?: { selected: boolean; onSelect: (selected: boolean) => void }
}) {
  const { t } = useTranslation("legendaryEvents")
  // The switches show a tap at once; the lane blocks follow in the selection's transition.
  const [shown, showLanes] = useOptimistic(lanes.shown)
  const labelId = useId()
  const bar = useRef<HTMLDivElement>(null)
  useStickyHeightVar(bar, LE_LANES_HEIGHT_VAR, isMobile)
  if (isMobile) {
    // Sticks under the sticky tab strip, at the strip's measured height (LE audit 4, E3), so the
    // lane can be switched far down a long tab.
    return (
      <div
        className="sticky top-[calc(var(--mobile-sticky-top)+var(--le-tabs-h,3.625rem))] z-20 -mx-4 bg-background px-4 py-1"
        data-sticky="true"
        data-testid="legendary-event-lane-picker-bar"
        ref={bar}
      >
        <ToggleGroup
          aria-label={t("tabs.laneLabel")}
          className="w-full"
          data-testid="legendary-event-lane-picker"
          onValueChange={(next) => {
            // A pressed lane stays pressed: one lane always shows.
            if (!next) return
            if (next === ALL) {
              all?.onSelect(true)
              return
            }
            all?.onSelect(false)
            startTransition(() => {
              showLanes([next as LegendaryEventLaneId])
              lanes.onPick(next as LegendaryEventLaneId)
            })
          }}
          spacing={0}
          type="single"
          value={all?.selected ? ALL : shown[0]}
          variant="outline"
        >
          {LEGENDARY_EVENT_LANE_IDS.map((lane) => (
            <ToggleGroupItem
              className="flex-1 px-3"
              data-testid={`legendary-event-lane-pick-${lane}`}
              id={`le-lane-pick-${lane}`}
              key={lane}
              value={lane}
            >
              {t(`lanes.${lane}`)}
            </ToggleGroupItem>
          ))}
          {all ? (
            <ToggleGroupItem
              className="flex-1 px-3"
              data-testid="legendary-event-lane-pick-all"
              value={ALL}
            >
              {t("tabs.allLanes")}
            </ToggleGroupItem>
          ) : null}
        </ToggleGroup>
      </div>
    )
  }
  // Desktop: a labelled row of filter chips, each with its own on/off state and a check while its
  // lane shows, so it reads as "pick any" and not as one pill (audit X1).
  return (
    <ToolbarField
      label={t("tabs.lanesLabel")}
      labelId={labelId}
      testId="legendary-event-lane-field"
    >
      <ToggleGroup
        aria-labelledby={labelId}
        className="self-start"
        data-testid="legendary-event-lane-switches"
        onValueChange={(next) => {
          // The last shown lane stays: one lane always shows.
          if (next.length === 0) return
          startTransition(() => {
            showLanes(
              LEGENDARY_EVENT_LANE_IDS.filter((laneId) => next.includes(laneId))
            )
            for (const laneId of LEGENDARY_EVENT_LANE_IDS) {
              const on = next.includes(laneId)
              if (on !== lanes.shown.includes(laneId))
                lanes.onToggle(laneId, on)
            }
          })
        }}
        spacing={1}
        type="multiple"
        value={[...shown]}
        variant="outline"
      >
        {LEGENDARY_EVENT_LANE_IDS.map((laneId) => (
          <ToggleGroupItem
            className={cn("px-3", FILTER_CHIP_CLASS_NAME)}
            data-lane={laneId}
            data-testid="legendary-event-lane-switch"
            id={`le-lane-switch-${laneId}`}
            key={laneId}
            value={laneId}
          >
            {t(`lanes.${laneId}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </ToolbarField>
  )
}
