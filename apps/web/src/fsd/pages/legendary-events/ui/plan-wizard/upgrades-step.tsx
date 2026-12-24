import { useRef, useState } from "react"
import type { Ref } from "react"
import { useTranslation } from "react-i18next"
import { Plus, Undo2 } from "lucide-react"
import { Link } from "react-router"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { EntityIcon, HowToRead, SegmentedControl } from "@/shared/ui"

import type { LegendaryEventRun } from "@/entities/legendary-event"
import { PlanningSettingsDialog } from "@/entities/planning-setting"

import {
  daysLeft,
  shortfallReasons,
  upgradeGroups,
  upgradesVerdict,
} from "../../model/plan-wizard/upgrades-step.model"
import type {
  ShortfallReason,
  UpgradeGroup,
  UpgradesVerdict,
} from "../../model/plan-wizard/upgrades-step.model"
import { hasTeamAdjustments } from "../../model/plan-wizard/plan-evaluator"
import type { TickMode } from "../../model/plan-wizard/plan-draft"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import { formatEstimateDate, useDateLocale, numberFormat } from "@/shared/lib"

import { AddUpgradeDialog } from "./add-upgrade-dialog"
import { UpgradeCard } from "./upgrade-card"

const TICK_MODES = ["justEnough", "all", "none"] as const
const TICK_ACTION: Record<TickMode | "byHand", (draft: PlanDraft) => void> = {
  justEnough: (draft) => draft.tickJustEnough(),
  all: (draft) => draft.tickAll(),
  none: (draft) => draft.tickNone(),
  // Not an option of its own: ticks set by hand match none of the three.
  byHand: () => undefined,
}

/**
 * Step 2 (spec: upgrades step groups by run with quick actions): the recommendations grouped by the
 * first run they help, each a card to tick. Just enough, All and None set the ticks and show which
 * of them holds; the target's recommendations start ticked and new finds are ticked until the user
 * ticks by hand. The line below says whether the ticked ones reach the target.
 */
export function UpgradesStep({
  draft,
  onSkipTeams,
}: {
  draft: PlanDraft
  /** Opens Review with the teams as they are. */
  onSkipTeams: () => void
}) {
  // Held above the list: changing a setting reruns the search and removes the note, while the
  // dialog stays open.
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  return (
    <>
      <UpgradesStepContent
        draft={draft}
        headingRef={headingRef}
        settingsButtonRef={settingsButtonRef}
        onOpenSettings={() => setSettingsOpen(true)}
        onSkipTeams={onSkipTeams}
      />
      {settingsOpen ? (
        <PlanningSettingsDialog
          // Back to its button, or to the step's heading once the note with the button is gone.
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            const target = settingsButtonRef.current ?? headingRef.current
            target?.focus()
          }}
          onOpenChange={setSettingsOpen}
          open
        />
      ) : null}
    </>
  )
}

function UpgradesStepContent({
  draft,
  headingRef,
  settingsButtonRef,
  onOpenSettings,
  onSkipTeams,
}: {
  draft: PlanDraft
  headingRef: Ref<HTMLHeadingElement>
  settingsButtonRef: Ref<HTMLButtonElement>
  onOpenSettings: () => void
  onSkipTeams: () => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const dateLocale = useDateLocale()
  const isMobile = useIsMobile()
  const [adding, setAdding] = useState(false)
  const addRef = useRef<HTMLButtonElement>(null)
  const lastRun = draft.runs.at(-1) ?? draft.horizon
  const {
    shownRecommendations: recommendations,
    chosenTarget,
    evaluation,
    withoutUpgradesCeiling,
    planAnyway,
    beyond,
  } = draft
  // Plan anyway plans for every run, the plan itself up to its horizon.
  const lateRun = planAnyway.active ? lastRun : draft.horizon

  // Days are only worth using on upgrades the list has.
  const hasUpgrades =
    "recommendations" in recommendations &&
    recommendations.recommendations.length > 0
  const left = daysLeft(
    draft.inputs.runStarts,
    draft.horizon,
    draft.inputs.nowMs
  )
  const beyondStep = beyond ? t(`outlook.steps.${beyond.step}`) : null

  const header = (
    <div className="flex flex-col gap-1">
      <h2
        className="text-lg font-semibold outline-none"
        ref={headingRef}
        tabIndex={-1}
      >
        {left === null || !hasUpgrades
          ? t("planWizard.upgrades.heading")
          : t("planWizard.upgrades.headingDays", { count: left })}
      </h2>
      <HowToRead summary={t("planWizard.upgrades.howTo.summary")}>
        <ul className="flex list-disc flex-col gap-1 ps-4">
          <li>{t("planWizard.upgrades.howTo.picked")}</li>
          <li>{t("planWizard.upgrades.howTo.points")}</li>
          <li>{t("planWizard.upgrades.howTo.dates")}</li>
        </ul>
      </HowToRead>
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
  const verdict = upgradesVerdict(
    targetPoints,
    withoutUpgradesCeiling,
    ceiling,
    beyond?.points
  )

  const groupHeading = (run: UpgradeGroup["run"]) => {
    switch (run) {
      case "later":
        return t("planWizard.upgrades.groupLater", { run: lateRun })
      case "undated":
        return t("planWizard.upgrades.groupUndated")
      default:
        return t("planWizard.upgrades.group", { run })
    }
  }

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
      <div className="flex flex-col gap-2">
        {header}
        {onslaughtNotice}
      </div>
      {planAnyway.active ? (
        <PlanAnywayNotice
          lastRun={lastRun}
          onOff={() => draft.setPlanAnyway(false)}
        />
      ) : null}
      {draft.leftOutUnits > 0 ? (
        <HowToRead
          data-testid="plan-wizard-upgrades-left-out"
          summary={t("planWizard.upgrades.leftOutSummary", {
            count: draft.leftOutUnits,
          })}
        >
          <div className="flex flex-col items-start gap-2">
            {t("planWizard.upgrades.leftOutBody")}
            <Button
              onClick={onOpenSettings}
              ref={settingsButtonRef}
              size="sm"
              variant="outline"
            >
              {t("planWizard.upgrades.leftOutSettings")}
            </Button>
          </div>
        </HowToRead>
      ) : null}
      {finishedEmpty ? null : (
        <>
          <SegmentedControl
            label={t("planWizard.upgrades.quick.label")}
            onValueChange={(mode) => TICK_ACTION[mode](draft)}
            options={TICK_MODES.map((mode) => ({
              value: mode,
              label:
                mode === "justEnough" && beyondStep
                  ? // The line below the list names the step; its name here overflows phones.
                    t("planWizard.upgrades.quick.nextStep")
                  : t(`planWizard.upgrades.quick.${mode}`),
            }))}
            stacked={isMobile}
            testId="plan-wizard-upgrades-actions"
            value={draft.tickMode ?? "byHand"}
          />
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
          <DatesNote draft={draft} lateRun={lateRun} />
          {upgradeGroups(
            list.map((entry, index) => draft.farmingOf(index) ?? entry)
          ).map((group) => (
            <section
              className="flex flex-col gap-2"
              data-run={group.run}
              data-testid="plan-wizard-upgrade-group"
              key={group.run}
            >
              <h3 className="text-sm font-semibold">
                {groupHeading(group.run)}
              </h3>
              <ol className="flex flex-col gap-2">
                {group.indexes.map((index) => (
                  <UpgradeCard draft={draft} index={index} key={index} />
                ))}
              </ol>
            </section>
          ))}
        </>
      )}
      {draft.skippedUnits.length > 0 ? <SkippedUnits draft={draft} /> : null}
      <Button
        className="self-start"
        data-testid="plan-wizard-add-upgrade-open"
        onClick={() => setAdding(true)}
        ref={addRef}
        variant="outline"
      >
        <Plus aria-hidden="true" />
        {t("planWizard.upgrades.own.add")}
      </Button>
      {adding ? (
        <AddUpgradeDialog
          draft={draft}
          onClose={() => setAdding(false)}
          // Opened from state, so focus goes back to its button by hand.
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            addRef.current?.focus()
          }}
        />
      ) : null}
      {recommendations.status === "running" && !draft.targetSettled ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t("planWizard.upgrades.running")}
        </p>
      ) : null}
      {verdict ? (
        <VerdictLine
          anyway={planAnyway.active}
          beyondStep={beyondStep}
          verdict={verdict}
        />
      ) : null}
      {planAnyway.ready ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="plan-wizard-upgrades-anyway-ready"
        >
          {t(
            planAnyway.ready.all
              ? "planWizard.upgrades.anyway.ready"
              : "planWizard.upgrades.anyway.readySome",
            {
              date: formatEstimateDate(
                planAnyway.ready.date,
                dateLocale,
                "shortWithYear"
              ),
              count: planAnyway.ready.days,
            }
          )}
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
      <Button
        className="h-auto self-start px-0 text-left whitespace-normal"
        data-testid="plan-wizard-skip-teams"
        onClick={onSkipTeams}
        variant="link"
      >
        {hasTeamAdjustments(draft.adjustments)
          ? t("planWizard.upgrades.goToReview")
          : t("planWizard.upgrades.skipTeams")}
      </Button>
    </section>
  )
}

/** Which order of goals the dates follow, when that is not plain from the Goals page: the plan's goals
 *  first, or the player's order when it leaves upgrades late that First has in time. Or that they leave
 *  the other goals out, when those could not be counted. */
function DatesNote({
  draft,
  lateRun,
}: {
  draft: PlanDraft
  /** The run an upgrade that helps none is too late for. */
  lateRun: LegendaryEventRun
}) {
  const { t } = useTranslation("legendaryEvents")
  const { goals, readySoonerFirst } = draft
  const text = () => {
    if (goals.status === "failed") return t("planWizard.upgrades.datesFailed")
    if (goals.status !== "ready") return null
    if (goals.placement === "first") return t("planWizard.upgrades.datesFirst")
    return readySoonerFirst > 0
      ? t("planWizard.upgrades.datesLate", {
          count: readySoonerFirst,
          run: lateRun,
        })
      : null
  }
  const note = text()
  if (note === null) return null
  return (
    <p
      className="text-sm text-muted-foreground"
      data-testid="plan-wizard-upgrades-dates"
    >
      {note}
    </p>
  )
}

/** The units the player asked to leave out, each one tap from being suggested again. */
function SkippedUnits({ draft }: { draft: PlanDraft }) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <div
      className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
      data-testid="plan-wizard-skipped-units"
    >
      {t("planWizard.upgrades.skipped")}
      {draft.skippedUnits.map((unitId) => {
        const name = draft.inputs.nameOf(unitId)
        return (
          <Button
            aria-label={t("planWizard.upgrades.unskip", { name })}
            key={unitId}
            onClick={() => draft.unskipUnit(unitId)}
            size="sm"
            variant="outline"
          >
            <Undo2 aria-hidden="true" />
            <EntityIcon
              alt=""
              className="rounded-full"
              size="icon"
              src={characterIcon(unitId as UnitId)}
            />
            {name}
          </Button>
        )
      })}
    </div>
  )
}

/** Whether the ticked upgrades reach the target; Plan anyway's counts them all as done. */
function VerdictLine({
  verdict,
  beyondStep,
  anyway,
}: {
  verdict: UpgradesVerdict
  beyondStep: string | null
  anyway: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const text = () => {
    switch (verdict.kind) {
      case "notNeeded": {
        return t("planWizard.upgrades.notNeeded")
      }
      case "cushion": {
        return t("planWizard.upgrades.cushion", {
          points: number.format(verdict.extra),
        })
      }
      case "beyond": {
        return verdict.short > 0
          ? t("planWizard.upgrades.beyondShort", {
              step: beyondStep,
              points: number.format(verdict.short),
            })
          : t("planWizard.upgrades.beyondReached", { step: beyondStep })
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
