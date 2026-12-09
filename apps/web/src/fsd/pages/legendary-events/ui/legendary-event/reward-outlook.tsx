import { Trans, useTranslation } from "react-i18next"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"
import type { LegendaryEventResource } from "@workspace/game-catalog"
import type { ReactNode } from "react"
import { Skeleton } from "@workspace/ui/components/skeleton"

import type { RewardProjection } from "@/entities/legendary-event"
import { HowToRead, IconLine, InfoPopover } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type { RewardOutlookViewModel } from "../../model/legendary-event/legendary-event-page.view-model"
import { StepIcon } from "./run-status-icons"
import { useResourceIconComponents } from "./use-resource-icon-components"

/**
 * The Run status card's Reward outlook (design D6): the next ascension step, the chests and
 * currency it takes and the points milestone that covers the rest, each in one line, then a "How
 * this is worked out" disclosure. Hidden when the synced data or the event's ladder is unavailable
 * (the card's own failure note stands).
 */
export function RewardOutlook({
  outlook,
  compact = false,
  currencyIcon,
}: {
  outlook: RewardOutlookViewModel
  /** The event's currency icon (`useEventCurrencyIcon`); a coin without one. */
  currencyIcon?: string
  /** Under the Now / End of run table (which shows the shards and the step line): the step moves
   *  into the heading ("To reach 4 stars") and its shards line is dropped; nothing once every step
   *  is reached. */
  compact?: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  if (outlook.kind === "unavailable") return null
  const goal = outlook.kind === "ready" ? outlook.projection.goal : null
  if (compact && goal?.step === "fullyAscended") return null
  return (
    <section
      aria-labelledby="legendary-event-outlook-title"
      className="flex flex-col gap-2 border-t pt-3"
      data-testid="reward-outlook"
    >
      <div className="flex items-center gap-1">
        <h3
          className="flex items-center gap-1 text-sm font-semibold"
          id="legendary-event-outlook-title"
        >
          {compact && goal && goal.step !== "fullyAscended" ? (
            <Trans
              components={{ step: <StepIcon step={goal.step} /> }}
              i18nKey="outlook.titleFor"
              ns="legendaryEvents"
            />
          ) : (
            t("outlook.title")
          )}
        </h3>
        {/* The compact card keeps "How this is worked out" in an "i" by the heading, out of the
            way of the figures (feedback Dec 9). */}
        {compact && outlook.kind === "ready" ? (
          <InfoPopover
            data-testid="reward-outlook-explain"
            label={t("outlook.explain.title")}
          >
            <ExplanationLines projection={outlook.projection} />
          </InfoPopover>
        ) : null}
      </div>
      {outlook.kind === "loading" ? (
        // About the loaded lines' height (three lines and the disclosure, wrapping on a phone),
        // so the card doesn't grow under the content below it (CLS audit 2026-11-15).
        <Skeleton
          className="h-40 w-full rounded-lg sm:h-32"
          data-testid="reward-outlook-loading"
        />
      ) : (
        <OutlookBody
          compact={compact}
          currencyIcon={currencyIcon}
          projection={outlook.projection}
        />
      )}
    </section>
  )
}

function OutlookBody({
  projection,
  compact,
  currencyIcon,
}: {
  projection: RewardProjection
  compact: boolean
  currencyIcon: string | undefined
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const icons = useResourceIconComponents(currencyIcon)
  const number = numberFormat(i18n.language)
  const decimal = numberFormat(i18n.language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const { goal, chests, currency, points, base } = projection

  const lines: {
    testId: string
    text: ReactNode
    icon?: LegendaryEventResource
  }[] = []
  if (goal.step === "fullyAscended") {
    lines.push({
      testId: "reward-outlook-complete",
      text: t("outlook.fullyAscended"),
    })
    if (projection.ladderLeft && projection.ladderLeft.chests > 0) {
      lines.push({
        testId: "reward-outlook-ladder-left",
        icon: "chests",
        text: t("outlook.ladderLeft", {
          count: projection.ladderLeft.chests,
          chests: number.format(projection.ladderLeft.chests),
          shards: number.format(projection.ladderLeft.shards),
        }),
      })
    }
  } else if (!compact) {
    lines.push({
      testId: "reward-outlook-next",
      icon: "shards",
      text: t("outlook.next", {
        step: t(`outlook.steps.${goal.step}`),
        shards: number.format(base.shards),
        threshold: number.format(goal.threshold),
      }),
    })
  }
  if (chests?.beyondChestLadder) {
    lines.push({
      testId: "reward-outlook-beyond-chests",
      text: t("outlook.beyondChests", {
        required: number.format(chests.required),
        ladder: number.format(chests.ladderSize),
      }),
    })
  } else if (chests && currency) {
    // The line's own icons name the chests and the currency (feedback Dec 9).
    lines.push({
      testId: "reward-outlook-chests",
      text: (
        <Trans
          components={icons}
          count={chests.toGo}
          i18nKey="outlook.chests"
          ns="legendaryEvents"
          values={{
            chests: number.format(chests.toGo),
            currency: number.format(currency.forChestsToGo),
          }}
        />
      ),
    })
  }
  if (points?.state === "affordableNow") {
    lines.push({
      testId: "reward-outlook-affordable",
      text: t("outlook.affordableNow"),
    })
  } else if (points?.state === "coveredByLaterRuns") {
    lines.push({
      testId: "reward-outlook-covered-later",
      text: t("outlook.coveredByLaterRuns", {
        currency: number.format(points.shortNow),
      }),
    })
  } else if (points?.state === "milestone") {
    lines.push({
      testId: "reward-outlook-points",
      text: (
        <Trans
          components={icons}
          i18nKey="outlook.points"
          ns="legendaryEvents"
          values={{
            points: number.format(points.pointsToGo),
            target: number.format(points.cumulativePoints),
            battles: decimal.format(points.averageBattlesPerLane),
          }}
        />
      ),
    })
  } else if (points?.state === "beyondPointsLadder") {
    lines.push({
      testId: "reward-outlook-beyond-points",
      text: t("outlook.beyondPoints", {
        currency: number.format(points.currencyShort),
      }),
    })
  }

  return (
    <>
      {projection.synced ? null : (
        <p
          className="text-xs text-muted-foreground"
          data-testid="reward-outlook-no-entry"
        >
          {t("outlook.noEntry")}
        </p>
      )}
      <ul className="flex flex-col gap-1 text-sm">
        {lines.map((line) => (
          <IconLine
            icon={line.icon && legendaryEventResourceIcon(line.icon)}
            key={line.testId}
            testId={line.testId}
          >
            {line.text}
          </IconLine>
        ))}
      </ul>
      {compact ? null : (
        <HowToRead
          data-testid="reward-outlook-explain"
          summary={t("outlook.explain.title")}
        >
          <ExplanationLines projection={projection} />
        </HowToRead>
      )}
    </>
  )
}

function ExplanationLines({ projection }: { projection: RewardProjection }) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const { base } = projection
  const lines: string[] = [
    projection.synced
      ? t("outlook.explain.base", {
          currency: number.format(base.currency),
          chests: number.format(base.chestsClaimed),
          shards: number.format(base.shards),
          points: number.format(base.points),
        })
      : t("outlook.explain.noBase"),
  ]
  for (const run of projection.futureRuns) {
    if (run.missionCurrency > 0) {
      lines.push(
        t("outlook.explain.missions", {
          currency: number.format(run.missionCurrency),
          run: run.run,
        })
      )
    }
    if (run.bundleCurrency > 0) {
      lines.push(
        t("outlook.explain.bundle", {
          currency: number.format(run.bundleCurrency),
          run: run.run,
        })
      )
    }
    if (run.closeShards > 0) {
      lines.push(
        t("outlook.explain.closeShards", {
          shards: number.format(run.closeShards),
          run: run.run,
        })
      )
    }
  }
  if (
    projection.futureRuns.every(
      (run) =>
        run.missionCurrency === 0 &&
        run.bundleCurrency === 0 &&
        run.closeShards === 0
    )
  ) {
    lines.push(t("outlook.explain.noFutureInputs"))
  }
  lines.push(
    projection.bonusPerPayout > 0
      ? t("outlook.explain.bonus", {
          currency: number.format(projection.bonusPerPayout),
        })
      : t("outlook.explain.noBonus"),
    t("outlook.explain.startedRuns")
  )
  return (
    <ul
      className="flex list-disc flex-col gap-1 pl-5"
      data-testid="reward-outlook-explain-lines"
    >
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  )
}
