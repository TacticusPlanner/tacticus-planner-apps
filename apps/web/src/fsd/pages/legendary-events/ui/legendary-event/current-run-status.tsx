import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"
import type { LegendaryEventResource } from "@workspace/game-catalog"
import { Coins, Flag, FolderOpen, Sparkles, TriangleAlert } from "lucide-react"
import type { LucideIcon } from "lucide-react"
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
import { EntityIcon, IconLine } from "@/shared/ui"

import { buildCurrentRunStatusModel } from "../../model/legendary-event/current-run-status.view-model"
import type {
  RunStatusCountsOn,
  RunStatusGoal,
  RunStatusRow,
  RunStatusTokensShort,
  PlanGoalsNote,
} from "../../model/legendary-event/current-run-status.view-model"
import type { RunStatusViewModel } from "../../model/legendary-event/legendary-event-page.view-model"

const ROW_ICON: Record<RunStatusRow["key"], LegendaryEventResource | null> = {
  points: "points",
  currency: null,
  chests: "chests",
  shards: "shards",
}

/**
 * The run tab's Run status (spec: Run status on the run tab): the synced values and the end-of-run
 * forecast in one Now / End of run table, the next points milestone, and one line for the next
 * character step, so each fact shows once. The Reward outlook stays on Overview.
 * Before the event has a team (`planned` false) there is no forecast to show: the table keeps only
 * Now and one line asks for a plan (LE audit 2, E1), linking to the wizard when `planHref` is set.
 * `goalsNote` says the forecast counts the synced roster while the plan's upgrade goals are open
 * (LE audit 2, W1); `goalsView`, the forecast with those goals done, adds the points the plan
 * promises under the synced End of run figure, so the page and the wizard agree (LE audit 3, W3).
 */
export function CurrentRunStatus({
  runStatus,
  view,
  nowMs,
  planned = true,
  planHref,
  goalsNote = null,
  goalsView,
}: {
  runStatus: Extract<RunStatusViewModel, { kind: "synced" }>
  view: TokenPlanView
  goalsView?: TokenPlanView
  nowMs: number
  planned?: boolean
  planHref?: string
  goalsNote?: PlanGoalsNote | null
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const model = buildCurrentRunStatusModel(runStatus, view)
  const goalsPoints =
    planned && goalsNote && goalsView?.kind === "ready"
      ? withGoalsPoints(model, buildCurrentRunStatusModel(runStatus, goalsView))
      : null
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
        <table
          className="w-full max-w-md text-sm"
          data-testid="run-status-table"
        >
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="pb-1 text-left font-normal">
                <span className="sr-only">
                  {t("runStatus.current.resource")}
                </span>
              </th>
              {/* A lone "Now" over the only column reads as a stray word (LE audit 3, O2). */}
              <th
                className={cn(
                  "pb-1 text-right font-normal",
                  endLabel ? undefined : "sr-only"
                )}
              >
                {t("runStatus.current.now")}
              </th>
              {endLabel ? (
                <th className="pb-1 text-right font-normal">{endLabel}</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {model.rows.map((row) => (
              <tr data-testid={`run-status-row-${row.key}`} key={row.key}>
                <th className="py-0.5 text-left font-normal" scope="row">
                  <span className="flex items-center gap-2">
                    <RowIcon resource={ROW_ICON[row.key]} />
                    {t(`runStatus.current.rows.${row.key}`)}
                  </span>
                </th>
                <td className="py-0.5 text-right tabular-nums">
                  {number.format(row.now)}
                </td>
                {endLabel ? (
                  <td className="py-0.5 text-right tabular-nums">
                    {row.end === null
                      ? "—"
                      : row.key === "currency"
                        ? // Currency's end is what chests leave; the run earns more (LE audit 2, E5).
                          t("runStatus.current.currencyLeft", {
                            value: number.format(row.end),
                          })
                        : number.format(row.end)}
                    {row.gain === null ? null : (
                      <span className="ml-1 text-xs text-muted-foreground">
                        {t(
                          row.key === "currency"
                            ? "runStatus.current.gainEarned"
                            : "runStatus.current.gain",
                          { value: number.format(row.gain) }
                        )}
                      </span>
                    )}
                    {row.key === "points" && goalsPoints !== null ? (
                      <span
                        className="block text-xs text-muted-foreground"
                        data-testid="run-status-with-goals"
                      >
                        {t("runStatus.current.withGoals", {
                          value: number.format(goalsPoints),
                        })}
                      </span>
                    ) : null}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="flex flex-col gap-1 text-sm">
          <li data-testid="run-status-milestone">
            {model.milestone
              ? t("runStatus.milestone", {
                  points: number.format(model.milestone.pointsToGo),
                  milestone: model.milestone.milestone,
                  currency: number.format(model.milestone.engramPayout),
                })
              : t("runStatus.noMilestone")}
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
          {planned && goalsNote ? (
            <GlyphLine icon={FolderOpen} testId="run-status-goals-note">
              {t("runStatus.current.goalsNote", {
                count: goalsNote.count,
                project: goalsNote.projectName,
              })}{" "}
              <Button asChild className="h-auto p-0" variant="link">
                <Link to={goalsNote.href}>
                  {t("runStatus.current.openProject")}
                </Link>
              </Button>
            </GlyphLine>
          ) : null}
          {model.ohSoClose ? (
            <GlyphLine icon={TriangleAlert} testId="run-status-oh-so-close">
              {t("tokenPlan.forecast.ohSoClose", {
                shards: model.ohSoClose.shards,
                blackstone: number.format(model.ohSoClose.blackstone),
              })}
            </GlyphLine>
          ) : null}
        </ul>
      </div>
      {gap ? <MilestoneGapSection gap={gap} /> : null}
    </div>
  )
}

/** The end-of-run points with the plan's goals done, when they differ from the synced forecast. */
function withGoalsPoints(
  synced: ReturnType<typeof buildCurrentRunStatusModel>,
  goals: ReturnType<typeof buildCurrentRunStatusModel>
): number | null {
  const end = (model: typeof synced) =>
    model.rows.find((row) => row.key === "points")?.end ?? null
  const withGoals = end(goals)
  return withGoals !== null && withGoals !== end(synced) ? withGoals : null
}

function RowIcon({ resource }: { resource: LegendaryEventResource | null }) {
  if (resource === null) {
    return <Coins aria-hidden="true" className="size-icon shrink-0" />
  }
  return (
    <EntityIcon
      size="icon"
      alt=""
      className="shrink-0"
      src={legendaryEventResourceIcon(resource)}
    />
  )
}

/** The character step line (also the what-if panel's). */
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
  const step = (value: AscensionStep) => t(`outlook.steps.${value}`)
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
    const reached = [
      t("runStatus.current.stepThisRun", {
        step: step(goal.step),
        token: goal.token,
      }),
      goal.countsOn ? countsOnText(t, goal.countsOn) : null,
    ]
      .filter(Boolean)
      .join(" · ")
    const then = goal.then
    return (
      <GlyphLine icon={Sparkles} testId={testId}>
        {then
          ? `${reached} · ${
              then.tokensShort
                ? [
                    t("runStatus.current.thenTokens", {
                      step: step(then.step),
                      short: t("runStatus.current.tokensShort", {
                        count: then.tokensShort.tokens,
                      }),
                      shards: number.format(then.shardsShort),
                    }),
                    coveredText(then.tokensShort),
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : t("runStatus.current.then", {
                    step: step(then.step),
                    shards: number.format(then.shardsShort),
                  })
            }`
          : [reached, pastText(goal.past)].filter(Boolean).join(" · ")}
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
        {t("runStatus.current.laterTokens", {
          step: step(goal.step),
          short: shortText(goal.tokensShort),
        })}
        <span
          className="block text-xs text-muted-foreground"
          data-testid={`${testId}-shards`}
        >
          {[
            t("runStatus.current.shardsShortAtEnd", {
              shards: number.format(goal.shardsShort),
            }),
            at,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </GlyphLine>
    )
  }
  const short = t("runStatus.current.later", {
    step: step(goal.step),
    shards: number.format(goal.shardsShort),
  })
  return (
    <GlyphLine icon={Flag} testId={testId}>
      {at ? `${short} · ${at}` : short}
    </GlyphLine>
  )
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
}: {
  icon: LucideIcon
  children: ReactNode
  testId: string
}) {
  return (
    <li className="flex items-center gap-1.5" data-testid={testId}>
      <Icon
        aria-hidden="true"
        className="size-icon shrink-0 text-muted-foreground"
      />
      <span className="min-w-0">{children}</span>
    </li>
  )
}
