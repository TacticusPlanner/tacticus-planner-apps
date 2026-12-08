import { Trans, useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"

import type { Progression } from "@workspace/game-domain"
import type { LegendaryEventSchedule } from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"
import { CompactProgression } from "@/shared/ui"

import type { RunResultsViewModel } from "../../../model/legendary-event/overview/run-results.view-model"
import { useRunDays } from "../../../model/legendary-event/overview/use-run-date"

/**
 * The Overview's lead for a few days after a run (LE audit 4, A1): the run's points and date, the
 * planned points it was aiming for, the event unit's stars now, and Plan run N. See details opens
 * the run tab, where Last run lists each lane and team.
 */
export function RunResultsCard({
  results,
  progression,
  planHref,
  onSeeDetails,
  schedule,
}: {
  results: RunResultsViewModel
  /** The event unit's synced progression, undefined when not owned or not synced. */
  progression: Progression | undefined
  planHref: string | undefined
  onSeeDetails: () => void
  schedule: LegendaryEventSchedule
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const date = useRunDays(results, schedule)
  const { target } = results
  return (
    <Card data-testid="legendary-event-run-results">
      <CardHeader>
        <CardTitle>
          <h2>{t("results.title", { run: results.run })}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-3">
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span
            className="text-2xl font-semibold tabular-nums"
            data-testid="run-results-points"
          >
            {t("history.points", { points: number.format(results.points) })}
          </span>
          <span className="text-sm text-muted-foreground">{date}</span>
        </p>
        {target ? (
          <p
            className={
              target.reached
                ? "text-sm text-success-foreground"
                : "text-sm text-warning-foreground"
            }
            data-reached={target.reached}
            data-testid="run-results-target"
          >
            {t(
              target.reached ? "results.targetReached" : "results.targetShort",
              {
                target: number.format(target.points),
                gap: number.format(target.gap),
              }
            )}
          </p>
        ) : null}
        {progression ? (
          <p
            className="flex flex-wrap items-center gap-1 text-sm"
            data-testid="run-results-stars"
          >
            {/* The stars as icons (ui-style-guide rule 6), named by their text. */}
            <Trans
              components={{ stars: <CompactProgression value={progression} /> }}
              i18nKey="results.stars"
              ns="legendaryEvents"
            />
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {results.nextRun !== null && planHref ? (
            <Button asChild data-testid="run-results-plan">
              <Link to={planHref}>
                {t("results.planNext", { run: results.nextRun })}
              </Link>
            </Button>
          ) : null}
          <Button
            data-testid="run-results-details"
            onClick={onSeeDetails}
            type="button"
            variant="outline"
          >
            {t("results.details")}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
