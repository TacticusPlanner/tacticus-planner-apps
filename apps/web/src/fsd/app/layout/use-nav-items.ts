import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"

import {
  orderLegendaryEventsForHub,
  useLegendaryEvents,
  useMinuteNow,
} from "@/entities/legendary-event"
import type {
  LegendaryEventLifecycle,
  LegendaryEventLifecycleState,
} from "@/entities/legendary-event"
import { useEnabledFeatureFlags } from "@/shared/feature-flags"
import { useUnitName } from "@/shared/unit-name"

import { navItems } from "./nav-items"
import { useHiddenGuildRaidPaths } from "./use-hidden-guild-raid-paths"
import type { DynamicNavSubItem, NavItem } from "./nav-items"
import {
  formatEventCountdown,
  formatShortDate,
  useDateLocale,
  useStableByKey,
} from "@/shared/lib"

const DESCRIPTION_KEY = {
  active: "legendaryEvents.tabs.activeEventDescription",
  upcoming: "legendaryEvents.tabs.upcomingEventDescription",
  archived: "legendaryEvents.tabs.archivedEventDescription",
} as const satisfies Record<LegendaryEventLifecycleState, string>

/** The date and countdown the event's page header names ("Starts Dec 13 · in 5 days"): when the
 *  current run ends for an active event, when the next run starts for an upcoming one; nothing for
 *  an archived or TBA one, which keep their lifecycle description. */
function runDate(
  lifecycle: LegendaryEventLifecycle,
  dateLocale: string,
  locale: string,
  nowMs: number,
  t: TFunction<"common">
): string | undefined {
  // Archived and TBA events have no run start.
  if (lifecycle.runStartMs === undefined) return undefined
  const active = lifecycle.state === "active"
  const targetMs = active ? lifecycle.runEndMs : lifecycle.runStartMs
  return t(
    active
      ? "legendaryEvents.tabs.runEndsOn"
      : "legendaryEvents.tabs.runStartsOn",
    {
      date: formatShortDate(targetMs, dateLocale, nowMs),
      when: formatEventCountdown(targetMs, nowMs, locale),
    }
  )
}

/**
 * `navItems` with each section's `dynamicChildren` resolved (design D1). For `legendaryEvents`
 * the static All events child comes first, then every catalog event in hub order (active,
 * upcoming, archived), each described by its lifecycle; while the catalog read is pending or
 * failed only the static children remain, so every nav surface keeps working without the data.
 * A child naming a `featureFlag` is dropped while that flag is off, and a Guild Raid page the caller's
 * guild hides from their role is dropped once the guild pages have read the settings.
 */
export function useNavItems(): NavItem[] {
  const { t, i18n } = useTranslation("common")
  const dateLocale = useDateLocale()
  const events = useLegendaryEvents()
  // The description counts down ("in 5 days"): re-render each minute, and count from the same clock
  // the lifecycle was worked out with.
  useMinuteNow()
  const unitName = useUnitName()
  const ordered =
    events.status === "ready"
      ? orderLegendaryEventsForHub(
          events.data,
          events.nowMs,
          (event) => unitName("Character", event.id),
          i18n.language
        )
      : { active: [], upcoming: [], archived: [] }
  // Re-derived on each render (a lifecycle flip, a language or name change) from the cached reads;
  // kept by their serialized form (`useStableByKey`) so the items keep their identity while nothing
  // changed.
  const eventChildren: DynamicNavSubItem[] = [
    ...ordered.active,
    ...ordered.upcoming,
    ...ordered.archived,
  ].map(({ event, lifecycle }) => ({
    path: `/legendary-events/${event.id}`,
    label: unitName("Character", event.id),
    // One line with the date and countdown; the lifecycle words only when there is no date.
    description:
      runDate(lifecycle, dateLocale, i18n.language, events.nowMs, t) ??
      t(DESCRIPTION_KEY[lifecycle.state]),
    iconSrc: characterIcon(event.id as UnitId),
  }))
  const stableEventChildren = useStableByKey(
    JSON.stringify(eventChildren),
    eventChildren
  )
  // The running event (the earliest started, if two overlap): the phone bar's LE slot opens it, and
  // All events while none is running.
  const liveEvent = ordered.active[0]?.event
  const liveEventPath = liveEvent
    ? `/legendary-events/${liveEvent.id}`
    : undefined
  const enabledFlags = useEnabledFeatureFlags()
  const hiddenPaths = useHiddenGuildRaidPaths()
  const stableHiddenPaths = useStableByKey(hiddenPaths.join(","), hiddenPaths)

  return useMemo(
    () =>
      navItems.map((item) => {
        const children = item.children?.filter(
          (child) =>
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- FeatureFlag is `never` while no flag is defined; this check is the extension point for the next one.
            (child.featureFlag === undefined ||
              enabledFlags.includes(child.featureFlag)) &&
            !stableHiddenPaths.includes(child.path)
        )
        return item.dynamicChildren === "legendaryEvents"
          ? {
              ...item,
              children: [...(children ?? []), ...stableEventChildren],
              liveEntryPath: liveEventPath,
            }
          : children && children.length !== item.children?.length
            ? { ...item, children }
            : item
      }),
    [stableEventChildren, liveEventPath, enabledFlags, stableHiddenPaths]
  )
}
