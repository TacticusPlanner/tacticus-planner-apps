import { Trans, useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"
import type { LegendaryEventResource } from "@workspace/game-catalog"
import { Flag, Sparkles, TriangleAlert } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Fragment } from "react"
import type { ReactNode } from "react"
import { Link } from "react-router"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import {
  MilestoneGapSection,
  usePastLastStepText,
} from "@/features/legendary-event-tokens"
import type { TokenPlanView } from "@/features/legendary-event-tokens"
import type { AscensionStep } from "@/entities/legendary-event"
import { formatEventCountdown, numberFormat } from "@/shared/lib"
import { EntityIcon, IconLine, InfoPopover } from "@/shared/ui"

import {
  buildCurrentRunStatusModel,
  goalsDoneEnd,
} from "../../model/legendary-event/current-run-status.view-model"
import type {
  RunStatusCountsOn,
  RunStatusGoal,
  RunStatusRow,
  RunStatusTokensShort,
  PlanGoalsNote,
} from "../../model/legendary-event/current-run-status.view-model"
import type { RunStatusViewModel } from "../../model/legendary-event/legendary-event-page.view-model"
import { CurrencyIcon, StepIcon } from "./run-status-icons"
import { useResourceIconComponents } from "./use-resource-icon-components"

/** The tiles the card shows (feedback Dec 9): chests and currency are left out. */
const TILE_ROWS: ReadonlySet<RunStatusRow["key"]> = new Set([
  "points",
  "shards",
])

const ROW_ICON: Record<RunStatusRow["key"], LegendaryEventResource | null> = {
  points: "points",
  currency: null,
  chests: "chests",
  shards: "shards",
}

/**
 * The run tab's Run status (spec: Run status on the run tab): points and shards as two tiles, each
 * with its synced number and its end-of-run forecast, the next points milestone, and one line for
 * the next character step (Oh So Close as a warning callout), so each fact shows once. The Reward outlook stays on Overview.
 * Before the event has a team (`planned` false) there is no forecast to show: the table keeps only
 * Now and one line asks for a plan (LE audit 2, E1), linking to the wizard when `planHref` is set.
 * Resources show as the game's icons, and each End of run cell is one number and its gain; what the
 * run earns in currency and the figures with the plan's upgrade goals done (`goalsNote`,
 * `goalsView`: LE audit 2 W1, LE audit 3 W3) sit in the column's "i" (feedback Dec 9).
 */
export function CurrentRunStatus({
  runStatus,
  view,
  nowMs,
  planned = true,
  planHref,
  goalsNote = null,
  goalsView,
  currencyIcon,
}: {
  runStatus: Extract<RunStatusViewModel, { kind: "synced" }>
  view: TokenPlanView
  goalsView?: TokenPlanView
  nowMs: number
  planned?: boolean
  planHref?: string
  goalsNote?: PlanGoalsNote | null
  /** The event's currency icon (`useEventCurrencyIcon`); a coin without one. */
  currencyIcon?: string
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const icons = useResourceIconComponents(currencyIcon)
  const model = buildCurrentRunStatusModel(runStatus, view)
  const goalsModel =
    planned && goalsNote && goalsView?.kind === "ready"
      ? buildCurrentRunStatusModel(runStatus, goalsView)
      : null
  const goalsEnd = (key: RunStatusRow["key"]) =>
    goalsModel ? goalsDoneEnd(model, goalsModel, key) : null
  const { tokens } = model
  const tokensText = tokens
    ? t("tokens", { current: tokens.current, max: tokens.max })
    : null
  const runTokens = [
    model.tokensLeft === null
      ? null
      : t("runStatus.current.tokensLeft", { count: model.tokensLeft }),
    model.fromAds > 0
      ? t("runStatus.current.fromAds", { count: model.fromAds })
      : null,
    model.bonusDelivery > 0
      ? t("runStatus.current.bonusDelivery", { count: model.bonusDelivery })
      : null,
    model.unused > 0
      ? t("runStatus.current.unused", { count: model.unused })
      : null,
  ].filter((part) => part !== null)
  const endLabel =
    planned && model.endRun
      ? model.endRun.unknown
        ? t("runStatus.current.endNext")
        : t("runStatus.current.end", { run: model.endRun.run })
      : null
  const gap =
    view.kind === "ready" &&
    view.milestoneGap &&
    view.milestoneGap.run === model.endRun?.run
      ? view.milestoneGap
      : null
  const tiles = model.rows.filter((row) => TILE_ROWS.has(row.key))
  const goalRows = model.rows.flatMap((row) => {
    const value = goalsEnd(row.key)
    return value === null ? [] : [{ key: row.key, value }]
  })

  return (
    <div
      className="flex min-w-0 flex-col gap-3"
      data-testid="run-status-current"
    >
      {model.run === null && (!tokens || !tokensText) ? null : (
        <ul className="flex flex-col gap-1 text-sm">
          {model.run === null ? null : (
            <li className="text-muted-foreground" data-testid="run-status-run">
              {t("run", { run: model.run })}
            </li>
          )}
          {tokens && tokensText ? (
            <IconLine
              icon={legendaryEventResourceIcon("tokens")}
              testId="run-status-tokens"
            >
              {tokens.next === null
                ? tokensText
                : tokens.next.kind === "due"
                  ? t("runStatus.tokensDue", { tokens: tokensText })
                  : t("runStatus.tokensNext", {
                      tokens: tokensText,
                      when: formatEventCountdown(
                        tokens.next.targetMs,
                        nowMs,
                        i18n.language
                      ),
                    })}
              {runTokens.length > 0 ? (
                <span
                  className="block text-xs text-muted-foreground"
                  data-testid="run-status-run-tokens"
                >
                  {runTokens.join(" · ")}
                </span>
              ) : null}
              {model.adTodayPending ? (
                <span
                  className="block text-xs text-muted-foreground"
                  data-testid="run-status-ad-today"
                >
                  {t("tokenPlan.forecast.adToday")}
                </span>
              ) : null}
            </IconLine>
          ) : null}
        </ul>
      )}
      {/* On a wide card the table and the milestone / goal lines sit side by side rather than the
          table filling a third of the width (LE audit 2, E3; LE audit 3, O2). */}
      <div className="grid min-w-0 gap-3 lg:grid-cols-2 lg:items-start lg:gap-6">
        {/* Two tiles, points and shards, each with its number now and at the end of the run
            (feedback Dec 9: chests and currency left the card; the run's currency is in the
            "i"). */}
        <div
          className="flex min-w-0 flex-col gap-1"
          data-testid="run-status-table"
        >
          {endLabel ? (
            <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              {t("runStatus.current.nowAndEnd", { end: endLabel })}
              <EndOfRunInfo
                currencyIcon={currencyIcon}
                currencyRow={model.rows.find((row) => row.key === "currency")}
                goalRows={goalRows}
                goalsNote={goalsNote}
              />
            </p>
          ) : null}
          <ul className="grid max-w-md min-w-0 grid-cols-2 gap-2">
            {tiles.map((row) => (
              <li
                className="flex min-w-0 flex-col rounded-lg bg-muted/50 px-3 py-2"
                data-testid={`run-status-row-${row.key}`}
                key={row.key}
              >
                <span className="flex items-center gap-1.5">
                  <RowIcon
                    currencyIcon={currencyIcon}
                    label={t(`runStatus.current.rows.${row.key}`)}
                    rowKey={row.key}
                  />
                  <span className="text-lg font-semibold tabular-nums">
                    {number.format(row.now)}
                  </span>
                </span>
                {endLabel ? (
                  <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                    <span className="sr-only">{endLabel} </span>
                    {"→ "}
                    <span className="font-medium text-foreground">
                      {row.end === null ? "—" : number.format(row.end)}
                    </span>
                    {row.gain === null ? null : (
                      <span className="ml-1">
                        {t("runStatus.current.gain", {
                          value: number.format(row.gain),
                        })}
                      </span>
                    )}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
        <ul className="flex flex-col gap-1 text-sm">
          <li data-testid="run-status-milestone">
            {model.milestone ? (
              <Trans
                components={icons}
                i18nKey="runStatus.milestoneIcons"
                ns="legendaryEvents"
                values={{
                  points: number.format(model.milestone.pointsToGo),
                  milestone: model.milestone.milestone,
                  currency: number.format(model.milestone.engramPayout),
                }}
              />
            ) : (
              t("runStatus.noMilestone")
            )}
          </li>
          {planned && model.goal ? <GoalLine goal={model.goal} /> : null}
          {planned ? null : (
            <GlyphLine icon={Flag} testId="run-status-no-plan">
              {t("runStatus.current.noPlan", {
                run: model.endRun?.run ?? model.run ?? 1,
              })}
              {planHref ? (
                <>
                  {" "}
                  <Button asChild className="h-auto p-0" variant="link">
                    <Link to={planHref}>{t("planWizard.open")}</Link>
                  </Button>
                </>
              ) : null}
            </GlyphLine>
          )}
          {model.ohSoClose ? (
            <GlyphLine
              className="rounded-md bg-warning px-2 py-1 text-warning-foreground"
              iconClassName="text-warning-foreground"
              icon={TriangleAlert}
              testId="run-status-oh-so-close"
            >
              <Trans
                components={icons}
                i18nKey="runStatus.current.ohSoClose"
                ns="legendaryEvents"
                values={{
                  shards: number.format(model.ohSoClose.shards),
                  blackstone: number.format(model.ohSoClose.blackstone),
                }}
              />
            </GlyphLine>
          ) : null}
        </ul>
      </div>
      {gap ? <MilestoneGapSection gap={gap} /> : null}
    </div>
  )
}

/**
 * The End of run column's "i": what the run earns in currency (its gain is not end minus now:
 * chests spend it, LE audit 2 E5) and, while the plan's upgrade goals are open, each figure with
 * them done and a link to the project. Nothing when it has neither.
 */
function EndOfRunInfo({
  currencyRow,
  goalsNote,
  goalRows,
  currencyIcon,
}: {
  currencyRow: RunStatusRow | undefined
  goalsNote: PlanGoalsNote | null
  goalRows: readonly { key: RunStatusRow["key"]; value: number }[]
  currencyIcon: string | undefined
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const icons = useResourceIconComponents(currencyIcon)
  const earned =
    currencyRow && currencyRow.end !== null && currencyRow.gain !== null
      ? { gain: currencyRow.gain, left: currencyRow.end }
      : null
  if (!earned && !goalsNote) return null
  return (
    <InfoPopover
      className="-my-1"
      data-testid="run-status-end-info"
      label={t("runStatus.current.endInfo.label")}
    >
      {earned ? (
        <p data-testid="run-status-currency-earned">
          <Trans
            components={icons}
            i18nKey="runStatus.current.endInfo.currency"
            ns="legendaryEvents"
            values={{
              earned: number.format(earned.gain),
              left: number.format(earned.left),
            }}
          />
        </p>
      ) : null}
      {goalsNote ? (
        <div className="grid gap-1" data-testid="run-status-goals-note">
          <p>
            {t("runStatus.current.endInfo.goals", {
              count: goalsNote.count,
              project: goalsNote.projectName,
            })}
          </p>
          {goalRows.length > 0 ? (
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-foreground">
              {goalRows.map((row) => (
                <li
                  className="flex items-center gap-1 tabular-nums"
                  data-row={row.key}
                  data-testid="run-status-with-goals"
                  key={row.key}
                >
                  <RowIcon currencyIcon={currencyIcon} rowKey={row.key} />
                  {number.format(row.value)}
                </li>
              ))}
            </ul>
          ) : null}
          <Button asChild className="h-auto justify-start p-0" variant="link">
            <Link to={goalsNote.href}>
              {t("runStatus.current.openProject")}
            </Link>
          </Button>
        </div>
      ) : null}
    </InfoPopover>
  )
}

/** A table row's resource as the game's icon, named by `label` (the row header has no words). */
function RowIcon({
  rowKey,
  currencyIcon,
  label = "",
}: {
  rowKey: RunStatusRow["key"]
  currencyIcon: string | undefined
  label?: string
}) {
  const resource = ROW_ICON[rowKey]
  if (resource === null) {
    return <CurrencyIcon label={label} src={currencyIcon} />
  }
  return (
    <EntityIcon
      alt={label}
      className="inline-block shrink-0 align-text-bottom"
      size="icon"
      src={legendaryEventResourceIcon(resource)}
    />
  )
}

/** The character step line (also the what-if panel's): steps as their rarity and stars, shards as
 *  the game's icon. */
export function GoalLine({
  goal,
  testId = "run-status-goal",
}: {
  goal: RunStatusGoal
  testId?: string
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const pastText = usePastLastStepText()
  const icons = useResourceIconComponents(undefined)
  const stepText = (
    key:
      | "stepThisRun"
      | "then"
      | "thenTokens"
      | "later"
      | "laterTokens"
      | "shardsShortAtEnd",
    step: AscensionStep | null,
    values: Record<string, string | number>
  ) => (
    <Trans
      components={
        step === null ? icons : { ...icons, step: <StepIcon step={step} /> }
      }
      i18nKey={`runStatus.current.${key}`}
      ns="legendaryEvents"
      values={values}
    />
  )
  const coveredText = (short: RunStatusTokensShort) =>
    short.coveredBy === "none"
      ? null
      : t(`runStatus.current.coveredBy.${short.coveredBy}`)
  const shortText = (short: RunStatusTokensShort) =>
    [
      t("runStatus.current.tokensShort", { count: short.tokens }),
      coveredText(short),
    ]
      .filter(Boolean)
      .join(" · ")
  if (goal.kind === "allSteps") {
    const past = pastText(goal.past)
    const all = t("tokenPlan.forecast.allSteps")
    return (
      <GlyphLine icon={Sparkles} testId={testId}>
        {past ? `${all} · ${past}` : all}
      </GlyphLine>
    )
  }
  if (goal.kind === "thisRun") {
    const reached: ReactNode[] = [
      stepText("stepThisRun", goal.step, { token: goal.token }),
      goal.countsOn ? countsOnText(t, goal.countsOn) : null,
    ]
    const then = goal.then
    const rest: ReactNode[] = then
      ? then.tokensShort
        ? [
            stepText("thenTokens", then.step, {
              short: t("runStatus.current.tokensShort", {
                count: then.tokensShort.tokens,
              }),
              cost: number.format(then.stepShards),
              shards: number.format(then.shardsShort),
            }),
            coveredText(then.tokensShort),
          ]
        : [
            stepText("then", then.step, {
              cost: number.format(then.stepShards),
              shards: number.format(then.shardsShort),
            }),
          ]
      : [pastText(goal.past)]
    return (
      <GlyphLine icon={Sparkles} testId={testId}>
        {joinNodes([...reached, ...rest])}
      </GlyphLine>
    )
  }
  const at = goal.at
    ? t("runStatus.current.laterAt", {
        token: goal.at.token,
        run: goal.at.run,
      })
    : null
  if (goal.tokensShort) {
    return (
      <GlyphLine icon={Flag} testId={testId}>
        {stepText("laterTokens", goal.step, {
          cost: number.format(goal.stepShards),
          short: shortText(goal.tokensShort),
        })}
        <span
          className="block text-xs text-muted-foreground"
          data-testid={`${testId}-shards`}
        >
          {joinNodes([
            stepText("shardsShortAtEnd", null, {
              shards: number.format(goal.shardsShort),
            }),
            at,
          ])}
        </span>
      </GlyphLine>
    )
  }
  return (
    <GlyphLine icon={Flag} testId={testId}>
      {joinNodes([
        stepText("later", goal.step, {
          cost: number.format(goal.stepShards),
          shards: number.format(goal.shardsShort),
        }),
        at,
      ])}
    </GlyphLine>
  )
}

/** The parts that are set, joined by " · ". */
function joinNodes(parts: ReactNode[]): ReactNode {
  const kept = parts.filter(
    (part) => part !== null && part !== undefined && part !== ""
  )
  return kept.map((part, index) => (
    // The parts are fixed per render; their order is their identity.
    <Fragment key={index}>
      {index > 0 ? " · " : null}
      {part}
    </Fragment>
  ))
}

/** "counts on 2 ad tokens", "counts on bonus delivery" or both. */
function countsOnText(t: TFunction<"legendaryEvents">, on: RunStatusCountsOn) {
  if (on.ad > 0 && on.bonusDelivery) {
    return t("runStatus.current.countsOn.both", { count: on.ad })
  }
  return on.bonusDelivery
    ? t("runStatus.current.countsOn.bonusDelivery")
    : t("runStatus.current.countsOn.ads", { count: on.ad })
}

function GlyphLine({
  icon: Icon,
  children,
  testId,
  className,
  iconClassName,
}: {
  icon: LucideIcon
  children: ReactNode
  testId: string
  className?: string
  iconClassName?: string
}) {
  return (
    <li
      className={cn("flex items-center gap-1.5", className)}
      data-testid={testId}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "size-icon shrink-0",
          iconClassName ?? "text-muted-foreground"
        )}
      />
      <span className="min-w-0">{children}</span>
    </li>
  )
}
