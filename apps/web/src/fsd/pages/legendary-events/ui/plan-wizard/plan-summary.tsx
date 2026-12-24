import { useState } from "react"
import { useTranslation } from "react-i18next"
import { TriangleAlert } from "lucide-react"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"

import { writeCounts } from "../../model/plan-wizard/plan-create"
import type { PlanWrites } from "../../model/plan-wizard/plan-create"
import { planSummaryFacts } from "../../model/plan-wizard/plan-summary.model"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import { numberFormat } from "@/shared/lib"
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"

/**
 * The plan summary on every step (spec: plan summary on every step): the target and its verdict,
 * the ceiling against the points needed (or the spare points), the goals to create and the team
 * changes. A Too ambitious target shows its warning here with Change target. On desktop it is a
 * panel (a rail from 1536px; below that a wrapping line above the content, so the target cards
 * get the width to sit in two rows at 1280×800); on mobile a button in the footer that
 * opens it in a sheet (audit W1).
 */
export function PlanSummary({
  draft,
  writes,
  locked,
  onChangeTarget,
  mobile,
  hideCeiling = false,
}: {
  draft: PlanDraft
  writes: PlanWrites
  /** Leave out the spare / short line (the Target step, whose cards show their own). */
  hideCeiling?: boolean
  /** Create has run: the draft is frozen. */
  locked: boolean
  onChangeTarget: () => void
  mobile: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const [expanded, setExpanded] = useState(false)
  const facts = planSummaryFacts(draft)
  const counts = writeCounts(writes)
  const removed = writes.lanes.reduce(
    (sum, lane) => sum + lane.remove.length,
    0
  )
  const created = writes.lanes.reduce(
    (sum, lane) => sum + lane.create.length,
    0
  )

  if (!facts) return null
  const stepName = t(`outlook.steps.${facts.step}`)
  // Tight is about the chosen target, so it sits with it, not beside the next step's points.
  const headline = [
    t("planWizard.summary.target", {
      step: stepName,
      verdict: facts.checking
        ? t("planWizard.target.verdicts.checking")
        : t(`planWizard.target.verdicts.${facts.verdict}`),
    }),
    facts.kind !== "unreachable" && facts.tight
      ? t("planWizard.target.tight")
      : null,
  ]
    .filter(Boolean)
    .join(" · ")
  let ceiling: string
  if (facts.kind === "unreachable") {
    ceiling = t("planWizard.target.unreachable")
  } else {
    const spare = facts.ceiling - facts.points
    const margin =
      spare >= 0
        ? t("planWizard.summary.spare", { points: number.format(spare) })
        : t("planWizard.summary.short", { points: number.format(-spare) })
    // A target already reached with upgrades ticked: the step they go toward is the news.
    const toward =
      facts.toward &&
      t(
        facts.toward.short > 0
          ? "planWizard.summary.shortOf"
          : "planWizard.summary.reachesToo",
        {
          step: t(`outlook.steps.${facts.toward.step}`),
          points: number.format(facts.toward.short),
        }
      )
    ceiling = [
      toward ?? margin,
      facts.countedUpgrades > 0
        ? t("planWizard.summary.fromUpgrades", {
            points: number.format(facts.fromUpgrades),
            count: facts.countedUpgrades,
          })
        : null,
    ]
      .filter(Boolean)
      .join(" · ")
  }
  const goalsText = t("planWizard.summary.goals", { count: counts.goals })
  const best = draft.options.best
    ? t("planWizard.target.bestStep", {
        step: t(`outlook.steps.${draft.options.best}`),
      })
    : t("planWizard.target.noStep")

  const details = (
    <>
      <p data-testid="plan-wizard-summary-goals">{goalsText}</p>
      <p data-testid="plan-wizard-summary-teams">
        {[
          t("planWizard.summary.teamsNew", { count: created }),
          removed > 0
            ? t("planWizard.summary.teamsRemoved", { count: removed })
            : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {facts.tooAmbitious ? (
        // The shared warning Alert, with its icon so colour is not the only signal (rule 12).
        <Alert
          className="px-3 py-2"
          data-testid="plan-wizard-summary-warning"
          variant="warning"
        >
          <TriangleAlert aria-hidden="true" />
          <AlertDescription className="flex flex-col items-start gap-1">
            <span>{t("planWizard.banner", { step: stepName, best })}</span>
            <Button
              className="h-auto px-0"
              disabled={locked}
              onClick={() => {
                // On phones this sits in the summary sheet: close it so the Target step shows.
                setExpanded(false)
                onChangeTarget()
              }}
              variant="link"
            >
              {t("planWizard.bannerLink")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  )
  // Announced once, when the default target moves to the highest step within reach.
  const announcement = (
    <p
      aria-live="polite"
      // Read out only: the step shows "highest step within reach" once, under the cards (W6).
      className="sr-only"
      data-testid="plan-wizard-summary-moved"
    >
      {draft.movedToBest ? best : ""}
    </p>
  )

  if (mobile) {
    // Phones: the summary opens from a button in the wizard's footer (audit W1), and its sheet
    // carries a Too ambitious target's warning with Change target. The headline stays neutral, as
    // the verdict does on its card.
    return (
      <>
        <Button
          aria-label={t("planWizard.summary.open", {
            summary: `${headline} · ${hideCeiling ? goalsText : ceiling}`,
          })}
          className="h-auto w-full min-w-0 flex-col items-center gap-0 p-1 text-xs font-normal whitespace-normal"
          data-testid="plan-wizard-summary"
          onClick={() => setExpanded(true)}
          type="button"
          variant="ghost"
        >
          <span className="max-w-full truncate font-medium">{headline}</span>
          {hideCeiling ? (
            <span className="max-w-full truncate text-muted-foreground">
              {goalsText}
            </span>
          ) : (
            <span
              className="max-w-full truncate text-muted-foreground"
              data-testid="plan-wizard-summary-ceiling"
            >
              {ceiling}
            </span>
          )}
        </Button>
        <ResponsiveDialog
          data-testid="plan-wizard-summary-sheet"
          onOpenChange={setExpanded}
          open={expanded}
          width="narrow"
        >
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>
              {t("planWizard.summary.label")}
            </ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          <ResponsiveDialogBody className="flex flex-col gap-2 text-sm">
            <p className="font-medium">{headline}</p>
            {hideCeiling ? null : <p>{ceiling}</p>}
            <div className="flex flex-col gap-1 text-muted-foreground">
              {details}
            </div>
          </ResponsiveDialogBody>
        </ResponsiveDialog>
        {announcement}
      </>
    )
  }
  return (
    <aside
      aria-label={t("planWizard.summary.label")}
      className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-xl border px-3 py-2 text-sm 2xl:sticky 2xl:top-4 2xl:order-last 2xl:w-64 2xl:shrink-0 2xl:flex-col 2xl:items-stretch 2xl:gap-1.5 2xl:p-3"
      data-testid="plan-wizard-summary"
    >
      <h2 className="text-xs font-semibold text-muted-foreground">
        {t("planWizard.summary.label")}
      </h2>
      <p className="font-medium">{headline}</p>
      {hideCeiling ? null : (
        <p data-testid="plan-wizard-summary-ceiling">{ceiling}</p>
      )}
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-muted-foreground 2xl:flex-col 2xl:gap-1.5">
        {details}
      </div>
      {announcement}
    </aside>
  )
}
