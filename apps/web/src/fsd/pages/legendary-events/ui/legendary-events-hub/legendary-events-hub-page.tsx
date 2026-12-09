import { useTranslation } from "react-i18next"
import { CalendarClock } from "lucide-react"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import {
  useLegendaryEventRoster,
  useLegendaryEvents,
  useLegendaryEventsProgress,
  useMinuteNow,
} from "@/entities/legendary-event"
import { useTourPageSteps } from "@/shared/tour"
import { EmptyState, ErrorAlert } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import { LegendaryEventCard } from "./legendary-event-card"
import { useLegendaryEventsHubTutorial } from "./legendary-events-hub.tutorial"
import { buildHubViewModel } from "../../model/legendary-events-hub/legendary-events-hub.view-model"
import type {
  HubCardViewModel,
  HubViewModel,
} from "../../model/legendary-events-hub/legendary-events-hub.view-model"
import {
  HUB_UPCOMING_ID,
  useUpcomingJump,
} from "../../model/legendary-events-hub/use-upcoming-jump"

const GROUPS = ["active", "upNext", "notAnnounced", "archived"] as const
/** The groups of events that have not started yet; the tour points at their first card. */
const UPCOMING_GROUPS = new Set<(typeof GROUPS)[number]>([
  "upNext",
  "notAnnounced",
])

/** `/legendary-events`: every catalog Legendary Event under Active, Up next, Not announced yet and
 *  Archived. `#upcoming` (Home's "See all upcoming") scrolls to the first upcoming group.
 *  Desktop lays the cards out as a grid, mobile as a full-width stack. */
export function LegendaryEventsHubPage() {
  const { t, i18n } = useTranslation("legendaryEvents")
  const isMobile = useIsMobile()
  const events = useLegendaryEvents()
  // The cards count down, so the hub follows every minute, not only lifecycle flips.
  const nowMs = useMinuteNow()
  const progress = useLegendaryEventsProgress()
  const roster = useLegendaryEventRoster()
  const unitName = useUnitName()

  // Cheap to rebuild, and the unit names resolve asynchronously, so no memo.
  const view: HubViewModel | undefined =
    events.status === "ready"
      ? buildHubViewModel(
          events.data,
          progress,
          nowMs,
          (id) => unitName("Character", id),
          i18n.language,
          roster
        )
      : undefined
  useTourPageSteps(
    useLegendaryEventsHubTutorial({
      hasActive: (view?.active.length ?? 0) > 0,
      hasUpNext: (view?.upNext.length ?? 0) > 0,
      hasUpcoming:
        (view?.upNext.length ?? 0) + (view?.notAnnounced.length ?? 0) > 0,
    })
  )
  useUpcomingJump(view !== undefined)
  const firstUpcoming = GROUPS.find(
    (group) => UPCOMING_GROUPS.has(group) && (view?.[group].length ?? 0) > 0
  )

  if (events.status === "loading") {
    return (
      <div
        className="flex flex-col gap-3"
        data-testid="legendary-events-hub-loading"
      >
        <span className="sr-only">{t("hub.loading")}</span>
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    )
  }
  if (events.status === "error" || !view) {
    return (
      <ErrorAlert
        onRetry={events.retry}
        retryLabel={t("hub.retry")}
        testId="legendary-events-hub-error"
      >
        {t("hub.error")}
      </ErrorAlert>
    )
  }
  if (GROUPS.every((group) => view[group].length === 0)) {
    return (
      <EmptyState
        description={t("hub.empty")}
        testId="legendary-events-hub-empty"
      />
    )
  }

  return (
    <div
      className="flex min-w-0 flex-col gap-6"
      data-testid="legendary-events-hub"
    >
      {/* With an event up next, its card leads the page and says when it starts, so a line
          above it would only repeat it (LE audit 3, H2). */}
      {view.active.length === 0 && view.upNext.length === 0 ? (
        <NoActiveLine />
      ) : null}
      {GROUPS.map((group) =>
        view[group].length === 0 ? null : (
          <HubGroup
            cards={view[group]}
            group={group}
            id={group === firstUpcoming ? HUB_UPCOMING_ID : undefined}
            isMobile={isMobile}
            key={group}
            nowMs={nowMs}
            planPromptId={view.active[0]?.eventId ?? view.upNext[0]?.eventId}
            title={t(`hub.groups.${group}`)}
          />
        )
      )}
    </div>
  )
}

/** With no event running and none dated ahead: the shared empty state, not a bare grey line
 *  (ui-style-guide rule 3; audit H1). */
function NoActiveLine() {
  const { t } = useTranslation("legendaryEvents")
  return (
    <EmptyState
      className="py-6"
      description={t("hub.noActive")}
      icon={CalendarClock}
      testId="legendary-events-no-active"
      variant="empty"
    />
  )
}

function HubGroup({
  cards,
  group,
  id,
  isMobile,
  nowMs,
  planPromptId,
  title,
}: {
  cards: HubCardViewModel[]
  group: (typeof GROUPS)[number]
  id: string | undefined
  isMobile: boolean
  nowMs: number
  /** The next event to plan (the running one, else the first up next): its card offers Plan
   *  this event while it has no plan (LE audit 3, H1). */
  planPromptId: string | undefined
  title: string
}) {
  return (
    <section
      aria-label={title}
      // Clears the sticky app header when `#upcoming` scrolls the group to the top.
      className="flex min-w-0 scroll-mt-[calc(var(--mobile-sticky-top)+1rem)] flex-col gap-3 md:scroll-mt-[calc(var(--desktop-top-bar-height)+1rem)]"
      data-testid={`legendary-events-group-${group}`}
      data-upcoming={UPCOMING_GROUPS.has(group) ? "true" : undefined}
      id={id}
    >
      <h2 className="text-sm font-medium">{title}</h2>
      <ul
        className={cn(
          "min-w-0 gap-3",
          isMobile
            ? "flex flex-col"
            : "grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))]"
        )}
        data-layout={isMobile ? "stack" : "grid"}
        data-testid="legendary-events-list"
      >
        {cards.map((card) => (
          <li className="min-w-0" key={card.eventId}>
            <LegendaryEventCard
              card={card}
              nowMs={nowMs}
              planPrompt={card.eventId === planPromptId}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
