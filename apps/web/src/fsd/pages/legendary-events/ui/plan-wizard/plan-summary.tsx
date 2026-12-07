import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ChevronDown } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { writeCounts } from "../../model/plan-wizard/plan-create"
import type { PlanWrites } from "../../model/plan-wizard/plan-create"
import { planSummaryFacts } from "../../model/plan-wizard/plan-summary.model"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import { numberFormat } from "@/shared/lib"

/**
 * The plan summary on every step (spec: plan summary on every step): the target and its verdict,
 * the ceiling against the points needed (or the spare points), the goals to create and the team
 * changes. A Too ambitious target shows its warning here with Change target. On desktop it is a
 * panel (a rail from 1536px; below that a wrapping line above the content, so the target cards
 * get the width to sit in two rows at 1280×800); on mobile a one-line sticky
 * strip that expands on tap.
 */
export function PlanSummary({
  draft,
  writes,
  locked,
  onChangeTarget,
  mobile,
}: {
  draft: PlanDraft
  writes: PlanWrites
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
  const headline = t("planWizard.summary.target", {
    step: stepName,
    verdict: facts.checking
      ? t("planWizard.target.verdicts.checking")
      : t(`planWizard.target.verdicts.${facts.verdict}`),
  })
  let ceiling: string
  if (facts.kind === "unreachable") {
    ceiling = t("planWizard.target.unreachable")
  } else if (facts.ceiling >= facts.points) {
    ceiling = t(
      facts.withTicked
        ? "planWizard.summary.spareWithTicked"
        : "planWizard.summary.spare",
      { points: number.format(facts.ceiling - facts.points) }
    )
  } else {
    ceiling = t("planWizard.summary.ceiling", {
      ceiling: number.format(facts.ceiling),
      points: number.format(facts.points),
    })
  }
  const best = draft.options.best
    ? t("planWizard.target.bestStep", {
        step: t(`outlook.steps.${draft.options.best}`),
      })
    : t("planWizard.target.noStep")

  const details = (
    <>
      <p data-testid="plan-wizard-summary-goals">
        {t("planWizard.summary.goals", { count: counts.goals })}
      </p>
      <p data-testid="plan-wizard-summary-teams">
        {t("planWizard.summary.teams", {
          created: number.format(created),
          removed: number.format(removed),
        })}
      </p>
      {facts.tooAmbitious ? (
        <div
          className="flex flex-col items-start gap-1 rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1.5"
          data-testid="plan-wizard-summary-warning"
        >
          <span>{t("planWizard.banner", { step: stepName, best })}</span>
          <Button
            className="h-auto px-0"
            disabled={locked}
            onClick={onChangeTarget}
            variant="link"
          >
            {t("planWizard.bannerLink")}
          </Button>
        </div>
      ) : null}
    </>
  )
  // Announced once, when the default target moves to the highest step within reach.
  const announcement = (
    <p
      aria-live="polite"
      className={cn(!draft.movedToBest && "sr-only")}
      data-testid="plan-wizard-summary-moved"
    >
      {draft.movedToBest ? best : ""}
    </p>
  )

  if (mobile) {
    return (
      <aside
        aria-label={t("planWizard.summary.label")}
        className="sticky top-0 z-10 -mx-4 flex flex-col gap-1 border-b bg-background px-4 py-2 text-sm"
        data-testid="plan-wizard-summary"
      >
        <Pressable
          aria-expanded={expanded}
          className="flex min-h-11 w-full items-center gap-2 text-left"
          onClick={() => setExpanded((open) => !open)}
        >
          <span className="min-w-0 flex-1 truncate">
            <span className="font-medium">{headline}</span>
            {" · "}
            <span data-testid="plan-wizard-summary-ceiling">{ceiling}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-icon-sm transition-transform",
              expanded && "rotate-180"
            )}
          />
        </Pressable>
        {expanded || facts.tooAmbitious ? (
          <div className="flex flex-col gap-1 pb-1 text-muted-foreground">
            {details}
          </div>
        ) : null}
        {announcement}
      </aside>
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
      <p data-testid="plan-wizard-summary-ceiling">{ceiling}</p>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-muted-foreground 2xl:flex-col 2xl:gap-1.5">
        {details}
      </div>
      {announcement}
    </aside>
  )
}
