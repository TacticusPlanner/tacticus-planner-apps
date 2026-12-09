import { useTranslation } from "react-i18next"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Badge } from "@workspace/ui/components/badge"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

import { formatDateRange, useDateLocale } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

import type { QuestScheduleEntry } from "../model/quest-schedule"

/** The runs the strip shows: the running one and the next few. */
const RUNS_SHOWN = 4

/**
 * The calendar's running and upcoming quests as a strip of cards (Quest rework, item 5): the featured
 * hero's portrait and name, the run's dates and a Live or Next mark. Tapping a card opens that quest
 * (read-only when it is not the current one); the shown quest is marked. Past runs are left out, and
 * the strip hides when the calendar has no upcoming run. A phone scrolls it sideways.
 */
export function UpcomingQuests({
  schedule,
  nameOf,
  shownHeroId,
  onPick,
}: {
  schedule: readonly QuestScheduleEntry[]
  nameOf: (heroId: string) => string
  shownHeroId: string | null
  onPick: (heroId: string) => void
}) {
  const { t } = useTranslation("quest")
  const dateLocale = useDateLocale()
  const runs = schedule
    .filter((run) => run.status !== "past")
    .slice(0, RUNS_SHOWN)
  if (runs.length === 0) return null
  return (
    <section
      aria-labelledby="quest-upcoming-title"
      className="flex min-w-0 flex-col gap-2"
      data-testid="quest-upcoming"
    >
      <h3 className="text-sm font-semibold" id="quest-upcoming-title">
        {t("upcoming.title")}
      </h3>
      <ul className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1">
        {runs.map((run) => {
          const name = nameOf(run.heroId)
          const shown = run.heroId === shownHeroId
          return (
            <li className="shrink-0 snap-start" key={run.heroId}>
              <Pressable
                aria-current={shown ? "true" : undefined}
                aria-label={t("upcoming.pick", { hero: name })}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left",
                  shown ? "border-primary bg-primary/10" : "hover:bg-muted"
                )}
                data-hero={run.heroId}
                data-testid="quest-upcoming-run"
                onClick={() => onPick(run.heroId)}
              >
                <EntityIcon
                  size="icon-lg"
                  alt=""
                  className="shrink-0 rounded-full"
                  src={characterIcon(run.heroId as UnitId)}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-1.5">
                    <span className="max-w-36 truncate text-sm font-medium">
                      {name}
                    </span>
                    {run.status === "live" || run.status === "next" ? (
                      <Badge
                        variant={run.status === "live" ? "default" : "outline"}
                      >
                        {t(`picker.${run.status}`)}
                      </Badge>
                    ) : null}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatDateRange(run.startUtc, run.endUtc, dateLocale)}
                  </span>
                </span>
              </Pressable>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
