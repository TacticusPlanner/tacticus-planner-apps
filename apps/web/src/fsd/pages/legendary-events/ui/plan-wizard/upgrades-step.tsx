import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

import { useGoalLabels } from "@/features/legendary-event-goals"
import type { GoalLabels } from "@/features/legendary-event-goals"
import { EntityIcon, HowToRead, RankBadge } from "@/shared/ui"

import type { LegendaryEventRun, UpgradeStep } from "@/entities/legendary-event"
import { PlanningSettingsDialog } from "@/entities/planning-setting"

import {
  recommendationParts,
  shortfallReasons,
  upgradeGroups,
  shownGain,
  upgradesVerdict,
} from "../../model/plan-wizard/upgrades-step.model"
import type {
  ShortfallReason,
  UpgradesVerdict,
} from "../../model/plan-wizard/upgrades-step.model"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import { formatShortDate, useDateLocale, numberFormat } from "@/shared/lib"

/**
 * Step 2 (spec: upgrades step groups by run with quick actions): the recommendations grouped by the
 * first run they help, each with a tick, the points it adds, the ceiling after it against the
 * target and when it is ready. Just enough, All and None set the ticks; the target's
 * recommendations start ticked and new finds are ticked until the user ticks by hand. The line
 * below says whether the ticked ones reach the target.
 */
export function UpgradesStep({ draft }: { draft: PlanDraft }) {
  // Held above the list: turning "Raidable only" off reruns the search and removes the note, while
  // the dialog stays open.
  const [settingsOpen, setSettingsOpen] = useState(false)
  return (
    <>
      <UpgradesStepContent
        draft={draft}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      {settingsOpen ? (
        <PlanningSettingsDialog onOpenChange={setSettingsOpen} open />
      ) : null}
    </>
  )
}

function UpgradesStepContent({
  draft,
  onOpenSettings,
}: {
  draft: PlanDraft
  onOpenSettings: () => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const tickLabelId = useId()
  const dateLocale = useDateLocale()
  const number = numberFormat(i18n.language)
  const labels = useGoalLabels()
  const lastRun = draft.runs.at(-1) ?? draft.horizon
  const {
    shownRecommendations: recommendations,
    chosenTarget,
    evaluation,
    baseCeiling,
    planAnyway,
  } = draft

  const header = (
    <div className="flex flex-col gap-1">
      <h2 className="text-lg font-semibold">
        {t("planWizard.upgrades.heading")}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t("planWizard.upgrades.description")}
      </p>
    </div>
  )
  if (recommendations.status === "estimating") {
    return (
      <section
        className="flex flex-col gap-4"
        data-testid="plan-wizard-upgrades"
      >
        {header}
        <span className="sr-only">{t("planWizard.upgrades.estimating")}</span>
        <Skeleton className="h-40 w-full rounded-xl" />
      </section>
    )
  }
  if (recommendations.status === "unavailable") {
    return (
      <section
        className="flex flex-col gap-4"
        data-testid="plan-wizard-upgrades"
      >
        {header}
        <p className="text-sm text-muted-foreground">
          {t("planWizard.upgrades.unavailable")}
        </p>
      </section>
    )
  }

  const list = recommendations.recommendations
  const finishedEmpty = list.length === 0 && recommendations.status === "done"
  const targetPoints =
    chosenTarget?.kind === "points" ? chosenTarget.points : null
  // Plan anyway counts every ticked upgrade as done (spec: Plan anyway past this event's runs).
  const ceiling =
    (planAnyway.active ? planAnyway.ceiling : evaluation.ceiling) ?? 0
  const verdict = upgradesVerdict(targetPoints, baseCeiling, ceiling)

  const missingOnslaught = draft.missingOnslaughtAlliances
  const onslaughtNotice =
    missingOnslaught.length > 0 ? (
      // A one-line disclosure like the wizard's other notes, so the upgrades list opens on the
      // first screen (LE audit 4, W3); inside, the info text with a link button (LE audit 2, W7).
      <HowToRead
        data-testid="plan-wizard-upgrades-onslaught"
        summary={t("planWizard.upgrades.onslaughtSummary", {
          count: missingOnslaught.length,
        })}
      >
        <div className="flex flex-col items-start gap-2">
          {t("planWizard.upgrades.onslaughtMissing", {
            count: missingOnslaught.length,
            alliances: new Intl.ListFormat(i18n.language, {
              type: "conjunction",
            }).format(
              missingOnslaught.map((alliance) =>
                t(`common:alliances.${alliance}` as never, {
                  defaultValue: alliance,
                })
              )
            ),
          })}
          <Button asChild size="sm" variant="outline">
            <Link to="/my-game/onslaught">
              {t("planWizard.upgrades.onslaughtLink")}
            </Link>
          </Button>
        </div>
      </HowToRead>
    ) : null

  return (
    <section className="flex flex-col gap-4" data-testid="plan-wizard-upgrades">
      {header}
      {planAnyway.active ? (
        <PlanAnywayNotice
          lastRun={lastRun}
          onOff={() => draft.setPlanAnyway(false)}
        />
      ) : null}
      {onslaughtNotice}
      {draft.manualOnlyUnits > 0 ? (
        <HowToRead
          data-testid="plan-wizard-upgrades-raidable-only"
          summary={t("planWizard.upgrades.raidableOnlySummary", {
            count: draft.manualOnlyUnits,
          })}
        >
          <div className="flex flex-col items-start gap-2">
            {t("planWizard.upgrades.raidableOnlyLeftOut")}
            <Button onClick={onOpenSettings} size="sm" variant="outline">
              {t("planWizard.upgrades.raidableOnlySettings")}
            </Button>
          </div>
        </HowToRead>
      ) : null}
      {finishedEmpty ? null : (
        <>
          {/* A labelled row: "Tick" names what the three buttons do (LE audit 2, W7). */}
          <div
            aria-labelledby={tickLabelId}
            className="flex flex-wrap items-center gap-2"
            data-testid="plan-wizard-upgrades-actions"
            role="group"
          >
            <span className="text-sm text-muted-foreground" id={tickLabelId}>
              {t("planWizard.upgrades.quick.label")}
            </span>
            <Button onClick={draft.tickJustEnough} size="sm" variant="outline">
              {t("planWizard.upgrades.quick.justEnough")}
            </Button>
            <Button onClick={draft.tickAll} size="sm" variant="outline">
              {t("planWizard.upgrades.quick.all")}
            </Button>
            <Button onClick={draft.tickNone} size="sm" variant="outline">
              {t("planWizard.upgrades.quick.none")}
            </Button>
          </div>
          {draft.newSuggestions > 0 ? (
            <p
              className="flex flex-wrap items-center gap-x-2 text-sm"
              data-testid="plan-wizard-upgrades-new"
              role="status"
            >
              {t("planWizard.upgrades.newSuggestions", {
                count: draft.newSuggestions,
              })}
              <Button
                className="h-auto px-0"
                onClick={draft.tickNew}
                variant="link"
              >
                {t("planWizard.upgrades.tickNew")}
              </Button>
            </p>
          ) : null}
          {targetPoints !== null ? (
            <p className="text-sm text-muted-foreground">
              {t("planWizard.upgrades.ceilingNote")}
            </p>
          ) : null}
          {upgradeGroups(list).map((group) => (
            <section
              className="flex flex-col gap-2"
              data-run={group.run ?? "later"}
              data-testid="plan-wizard-upgrade-group"
              key={group.run ?? "later"}
            >
              <h3 className="text-sm font-semibold">
                {group.run === null
                  ? t("planWizard.upgrades.groupLater", { run: lastRun })
                  : t("planWizard.upgrades.group", { run: group.run })}
              </h3>
              <ol className="flex flex-col gap-2">
                {group.indexes.map((index) => {
                  const recommendation = list[index]
                  if (!recommendation) return null
                  const checked = draft.ticked.has(index)
                  const id = `plan-upgrade-${index}`
                  return (
                    <li
                      className={cn(
                        "flex items-start gap-3 rounded-xl border p-3",
                        checked && "border-primary/60"
                      )}
                      data-testid="plan-wizard-upgrade"
                      data-unit={recommendation.unitId}
                      key={`${recommendation.unitId}:${index}`}
                    >
                      <Checkbox
                        checked={checked}
                        className="mt-2"
                        id={id}
                        onCheckedChange={() => draft.toggle(index)}
                      />
                      <EntityIcon
                        size="portrait-sm"
                        alt=""
                        className="shrink-0 rounded-full"
                        src={characterIcon(recommendation.unitId as UnitId)}
                      />
                      {/* Name and points on one line, then the rank and its timing on the
                          next, so nothing wraps into a narrow middle column (LE audit 2, W5). */}
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex min-w-0 items-baseline justify-between gap-2">
                          <label className="truncate font-medium" htmlFor={id}>
                            {draft.inputs.nameOf(recommendation.unitId)}
                          </label>
                          <span className="shrink-0 text-sm font-medium tabular-nums">
                            {t("planWizard.upgrades.gain", {
                              points: number.format(
                                shownGain(list, index, baseCeiling)
                              ),
                            })}
                          </span>
                        </div>
                        <RecommendationSteps
                          steps={recommendation.steps}
                          labels={labels}
                        />
                        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 text-xs text-muted-foreground">
                          <span>
                            {t("planWizard.upgrades.readyAfter", {
                              count: Math.ceil(recommendation.farmingDays),
                              date: formatShortDate(
                                recommendation.readyMs,
                                dateLocale
                              ),
                            })}
                          </span>
                          <span
                            className="tabular-nums"
                            data-testid="plan-wizard-upgrade-ceiling"
                          >
                            {targetPoints === null
                              ? t("planWizard.upgrades.ceilingAfter", {
                                  ceiling: number.format(
                                    recommendation.ceilingAfter
                                  ),
                                })
                              : t("planWizard.upgrades.ceilingAfterTarget", {
                                  ceiling: number.format(
                                    recommendation.ceilingAfter
                                  ),
                                  points: number.format(targetPoints),
                                })}
                          </span>
                        </div>
                        {recommendation.alreadyPlanned ? (
                          <Badge className="self-start" variant="outline">
                            {t("planWizard.upgrades.alreadyPlanned")}
                          </Badge>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          ))}
        </>
      )}
      {recommendations.status === "running" && !draft.targetSettled ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t("planWizard.upgrades.running")}
        </p>
      ) : null}
      {verdict ? (
        <VerdictLine anyway={planAnyway.active} verdict={verdict} />
      ) : null}
      {planAnyway.ready ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="plan-wizard-upgrades-anyway-ready"
        >
          {t("planWizard.upgrades.anyway.ready", {
            date: formatShortDate(planAnyway.ready.readyMs, dateLocale),
            count: Math.ceil(planAnyway.ready.days),
          })}
        </p>
      ) : null}
      {recommendations.status === "done" ? (
        <StopNote
          empty={finishedEmpty}
          reasons={shortfallReasons(
            recommendations.stop,
            recommendations.upgradedCeiling,
            targetPoints
          )}
        />
      ) : null}
      {planAnyway.offered && !planAnyway.active ? (
        <PlanAnywayOffer onOn={() => draft.setPlanAnyway(true)} />
      ) : null}
    </section>
  )
}

/** Whether the ticked upgrades reach the target; Plan anyway's counts them all as done. */
function VerdictLine({
  verdict,
  anyway,
}: {
  verdict: UpgradesVerdict
  anyway: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const text = () => {
    switch (verdict.kind) {
      case "notNeeded": {
        return t("planWizard.upgrades.notNeeded")
      }
      case "reachable": {
        const points = number.format(verdict.spare)
        return anyway
          ? t("planWizard.upgrades.anyway.verdictReachable", { points })
          : t("planWizard.upgrades.verdictReachable", { points })
      }
      case "short": {
        const points = number.format(verdict.short)
        return anyway
          ? t("planWizard.upgrades.anyway.verdictShort", { points })
          : t("planWizard.upgrades.verdictShort", { points })
      }
    }
  }
  return (
    <p
      className="text-sm font-medium"
      data-testid="plan-wizard-upgrades-verdict"
    >
      {text()}
    </p>
  )
}

/** Plan anyway's offer under a target out of reach (spec: Plan anyway past this event's runs). */
function PlanAnywayOffer({ onOn }: { onOn: () => void }) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <div
      className="flex flex-col items-start gap-2 rounded-lg border p-3 text-sm"
      data-testid="plan-wizard-upgrades-anyway-offer"
    >
      <p className="text-muted-foreground">
        {t("planWizard.upgrades.anyway.offer")}
      </p>
      <Button onClick={onOn} size="sm" variant="outline">
        {t("planWizard.upgrades.anyway.on")}
      </Button>
    </div>
  )
}

/** What Plan anyway counts, with the way back to upgrades ready in time. */
function PlanAnywayNotice({
  lastRun,
  onOff,
}: {
  lastRun: LegendaryEventRun
  onOff: () => void
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <div
      className="flex flex-col items-start gap-1 rounded-lg border bg-muted/40 px-3 py-2 text-sm"
      data-testid="plan-wizard-upgrades-anyway"
      role="status"
    >
      <p>{t("planWizard.upgrades.anyway.active", { run: lastRun })}</p>
      <Button className="h-auto px-0" onClick={onOff} variant="link">
        {t("planWizard.upgrades.anyway.off")}
      </Button>
    </div>
  )
}

/** A recommendation's rank ("Rank to Gold III"), then what comes first: Unlock and the ascension
 *  the rank needs (spec: recommendations rank units up). */
function RecommendationSteps({
  steps,
  labels,
}: {
  steps: readonly UpgradeStep[]
  labels: GoalLabels
}) {
  const { t } = useTranslation("legendaryEvents")
  const parts = recommendationParts(steps)
  if (!parts) return null
  const ascension = parts.ascendsTo ? labels.progression(parts.ascendsTo) : null
  const first =
    parts.unlocksFirst && ascension
      ? t("planWizard.upgrades.unlocksAndAscendsFirst", { target: ascension })
      : parts.unlocksFirst
        ? t("planWizard.upgrades.unlocksFirst")
        : ascension
          ? t("planWizard.upgrades.ascendsFirst", { target: ascension })
          : null
  return (
    <>
      <span className="flex items-center gap-1.5 text-sm">
        {/* The rank's icon before "Rank to Diamond III" (audit W10). */}
        {/* Icon only: the line names the rank once (LE audit 2, W5). */}
        {parts.main.kind === "rank" ? (
          <RankBadge rank={parts.main.rank} showLabel={false} />
        ) : null}
        {labels.step(parts.main)}
      </span>
      {first ? (
        <span
          className="text-xs text-muted-foreground"
          data-testid="plan-wizard-upgrade-first"
        >
          {first}
        </span>
      ) : null}
    </>
  )
}

/** Why the recommendations stop short of the target (spec: the list says why it stops short), or
 *  that no upgrade adds points when the list is empty for no other reason. */
function StopNote({
  reasons,
  empty,
}: {
  reasons: readonly ShortfallReason[]
  empty: boolean
}) {
  const { t } = useTranslation("legendaryEvents")
  if (reasons.length === 0) {
    return empty ? (
      <p className="text-sm text-muted-foreground">
        {t("planWizard.upgrades.none")}
      </p>
    ) : null
  }
  const text = (reason: ShortfallReason) => {
    switch (reason.kind) {
      case "late": {
        return t("planWizard.upgrades.stopLate", {
          count: reason.count,
          run: reason.run,
        })
      }
      case "unestimated": {
        return t("planWizard.upgrades.stopUnestimated", {
          count: reason.count,
        })
      }
      case "noGain": {
        return t("planWizard.upgrades.stopNoGain", { run: reason.run })
      }
      case "cap": {
        return t("planWizard.upgrades.stopCap", { count: reason.count })
      }
    }
  }
  return (
    <div
      className="flex flex-col gap-1 text-sm text-muted-foreground"
      data-testid="plan-wizard-upgrades-shortfall"
      role="status"
    >
      {reasons.map((reason) => (
        <p key={reason.kind}>{text(reason)}</p>
      ))}
    </div>
  )
}
