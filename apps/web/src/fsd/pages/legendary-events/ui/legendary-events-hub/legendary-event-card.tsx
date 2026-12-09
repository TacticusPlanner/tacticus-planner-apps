import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import {
  CalendarClock,
  CircleCheck,
  CircleDashed,
  CirclePlay,
  FolderCheck,
  Sparkles,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { useLegendaryEventPlans } from "@/entities/legendary-event"
import { useEventProjects } from "@/features/project-management"
import { EntityIcon } from "@/shared/ui"
import {
  LegendaryEventLanes,
  LegendaryEventShardsProgress,
} from "@/widgets/legendary-event-progress"

import { EventTimingLines } from "../shared/event-timing-lines"
import {
  hubCardPlan,
  hubCardTeamCount,
} from "../../model/legendary-events-hub/legendary-events-hub.view-model"
import type {
  HubCardRunStatus,
  HubCardViewModel,
} from "../../model/legendary-events-hub/legendary-events-hub.view-model"
import {
  dateTimeFormat,
  formatShortDate,
  useDateLocale,
  numberFormat,
} from "@/shared/lib"

/** The icon and text style that set each run's status apart; past runs are muted with a check (audit X10: no strikethrough). */
const RUN_STATUS_STYLE: Record<
  HubCardRunStatus,
  { icon: LucideIcon; className: string }
> = {
  past: { icon: CircleCheck, className: "text-muted-foreground" },
  current: { icon: CirclePlay, className: "font-medium text-foreground" },
  upcoming: { icon: CalendarClock, className: "" },
  maybe: { icon: CircleDashed, className: "italic" },
}

/** One hub row: portrait, localized name and timing, every run's date (guessed when not
 *  announced) for an unfinished event, plus the synced run, tokens and points for the active
 *  event, and the plan's project and teams (or Plan this event on the next event to plan).
 *  Below, the event's progress as on Home's card: shards toward the next star and each lane's
 *  points.
 *  The name is the card's link, stretched over the whole card, so the plan button can sit
 *  inside it without nesting links. */
export function LegendaryEventCard({
  card,
  nowMs,
  planPrompt = false,
  testId,
}: {
  card: HubCardViewModel
  nowMs: number
  /** Whether the card invites a plan when it has none (the next event to plan). */
  planPrompt?: boolean
  testId?: string
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const dateLocale = useDateLocale()
  const number = numberFormat(i18n.language)
  const portrait = characterIcon(card.eventId as UnitId)
  const { synced } = card
  const month = dateTimeFormat(dateLocale, {
    month: "short",
    year: "numeric",
  })

  return (
    <div
      className={cn(
        "relative flex h-full min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 text-card-foreground transition-colors",
        "border-l-4 border-l-(--event-legendary) interactive-surface",
        "has-[[data-card-link]:focus-visible]:ring-3 has-[[data-card-link]:focus-visible]:ring-ring/50"
      )}
      data-state={card.lifecycle.state}
      data-testid={testId ?? "legendary-event-card"}
    >
      <div className="flex min-w-0 items-start gap-3">
        {portrait ? (
          <EntityIcon
            size="portrait-sm"
            alt=""
            className="shrink-0 rounded-full object-cover"
            src={portrait}
          />
        ) : (
          <span
            aria-hidden="true"
            className="size-portrait-sm shrink-0 rounded-full bg-muted"
          />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <p
            className="truncate font-semibold"
            data-testid="legendary-event-name"
          >
            <Link
              className="outline-none after:absolute after:inset-0 after:rounded-xl"
              data-card-link=""
              to={`/legendary-events/${card.eventId}`}
            >
              {card.name}
            </Link>
          </p>
          <EventTimingLines dateOnly lifecycle={card.lifecycle} nowMs={nowMs} />
          {card.runs.length > 0 ? (
            <ul
              aria-label={t("hub.runs")}
              className="space-y-0.5 text-xs text-muted-foreground"
              data-testid="legendary-event-runs"
            >
              {card.runs.map(({ run, startMs, guessed, status }) => {
                const { icon: Icon, className } = RUN_STATUS_STYLE[status]
                return (
                  <li
                    className="flex items-center gap-1.5"
                    data-guessed={guessed}
                    data-status={status}
                    data-testid={`legendary-event-run-${run}`}
                    key={run}
                  >
                    <Icon
                      aria-hidden="true"
                      className="size-icon-sm shrink-0"
                    />
                    <span className="sr-only">
                      {t(`hub.runStatus.${status}`)}
                    </span>
                    <span className={className}>
                      {t("hub.run", {
                        run,
                        date:
                          startMs === null
                            ? t("runDates.unknown")
                            : guessed
                              ? t("runDates.guessed", {
                                  date: month.format(startMs),
                                })
                              : formatShortDate(startMs, dateLocale),
                      })}
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : null}
          {synced.kind === "unavailable" ? (
            <p
              className="text-sm text-muted-foreground"
              data-testid="legendary-event-synced-unavailable"
            >
              {t("hub.syncedUnavailable")}
            </p>
          ) : null}
          {synced.kind === "entry" ? (
            <p
              className="flex flex-wrap gap-x-3 text-sm"
              data-testid="legendary-event-synced"
            >
              {synced.run === null ? null : (
                <span>{t("run", { run: synced.run })}</span>
              )}
              {synced.tokens ? (
                <span>
                  {t("tokens", {
                    current: synced.tokens.current,
                    max: synced.tokens.max,
                  })}
                </span>
              ) : null}
              <span>
                {t("points", { points: number.format(synced.points) })}
              </span>
            </p>
          ) : null}
          {card.lifecycle.state === "archived" ? null : (
            <HubCardPlanLine eventId={card.eventId} prompt={planPrompt} />
          )}
        </div>
      </div>
      {card.progress ? (
        <div
          className="mt-auto flex flex-col gap-3 border-t pt-3"
          data-testid="legendary-event-card-progress"
        >
          {card.progress.shards ? (
            <LegendaryEventShardsProgress shards={card.progress.shards} />
          ) : null}
          <LegendaryEventLanes compact lanes={card.progress.lanes} />
        </div>
      ) : null}
    </div>
  )
}

/** The card's plan line (LE audit 3, H1): "Project · N teams" once planned, Plan this event on
 *  the next event to plan, nothing otherwise or while unknown. */
function HubCardPlanLine({
  eventId,
  prompt,
}: {
  eventId: string
  prompt: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  const plans = useLegendaryEventPlans()
  const projects = useEventProjects(eventId)
  const plan = hubCardPlan({
    teams: hubCardTeamCount(
      plans.status === "ready" ? plans.data : undefined,
      eventId
    ),
    projects:
      projects.status === "ready"
        ? projects.projects.map(({ project }) => project.name)
        : undefined,
    prompt,
  })
  if (plan.kind === "none") return null
  if (plan.kind === "prompt") {
    return (
      // Above the stretched name link, so it opens the wizard rather than the event page.
      <Button asChild className="relative z-10 mt-1" size="sm">
        <Link to={`/legendary-events/${eventId}/plan/edit?from=overview`}>
          <Sparkles aria-hidden="true" />
          {t("planWizard.open")}
        </Link>
      </Button>
    )
  }
  return (
    <p
      className="flex min-w-0 items-center gap-1.5 text-sm"
      data-testid="legendary-event-card-planned"
    >
      <FolderCheck
        aria-hidden="true"
        className="size-icon shrink-0 text-muted-foreground"
      />
      <span className="truncate">
        {plan.project === null
          ? t("hub.plannedTeams", { count: plan.teams })
          : t("hub.planned", { project: plan.project, count: plan.teams })}
      </span>
    </p>
  )
}
