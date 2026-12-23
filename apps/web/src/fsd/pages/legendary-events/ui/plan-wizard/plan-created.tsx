import { useEffect, useRef } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { Check } from "lucide-react"
import { Button } from "@workspace/ui/components/button"

import { formatEstimateDate, useDateLocale } from "@/shared/lib"

import type { CreatedPlan } from "../../model/plan-wizard/plan-placement"

/**
 * The wizard's last screen (spec: finish screen says what to do next): what was created and where to
 * go now. Goals farmed first are in today's raids already; goals farmed after the others say when
 * they are ready.
 */
export function PlanCreated({
  plan,
  eventPath,
}: {
  plan: CreatedPlan
  eventPath: string
}) {
  const { t } = useTranslation("legendaryEvents")
  const dateLocale = useDateLocale()
  const heading = useRef<HTMLHeadingElement>(null)
  // The wizard's own controls are gone: the screen starts at its top, for screen readers too.
  useEffect(() => {
    window.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
  }, [])
  const {
    action,
    goals,
    existingGoals,
    teams,
    undated,
    placement,
    startWith,
    readyDate,
    projectId,
  } = plan
  const made = [
    goals > 0 ? t("planWizard.counts.goals", { count: goals }) : null,
    teams > 0 ? t("planWizard.counts.teams", { count: teams }) : null,
    // The heading already says it when nothing else was made.
    existingGoals > 0 && action !== "addGoals"
      ? t("planWizard.created.goalsAdded", { count: existingGoals })
      : null,
  ].filter((part) => part !== null)
  const date = formatEstimateDate(readyDate, dateLocale, "shortWithYear")
  let next: string | null = null
  if (placement === "first" && startWith !== null) {
    next = t("planWizard.created.startWith", { name: startWith })
  } else if (placement === "after" && date !== null) {
    next = t(
      undated > 0
        ? "planWizard.created.readyBySome"
        : "planWizard.created.readyBy",
      { date }
    )
  }
  const headline = () => {
    switch (action) {
      case "create": {
        return t("planWizard.created.heading")
      }
      case "addGoals": {
        return t("planWizard.created.goalsAdded", { count: existingGoals })
      }
      case "farmFirst":
      case "saveRunInputs":
      case "removeTeams":
      case "done": {
        return t("planWizard.created.saved")
      }
    }
  }
  return (
    <div
      className="mx-auto flex w-full max-w-md flex-col items-center gap-4 py-10 text-center"
      data-testid="plan-wizard-created"
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-success text-success-foreground">
        <Check aria-hidden="true" className="size-icon-md" />
      </span>
      <div className="flex flex-col gap-1">
        <h2
          className="text-lg font-semibold outline-hidden"
          ref={heading}
          tabIndex={-1}
        >
          {headline()}
        </h2>
        {made.length > 0 ? (
          <p className="text-sm text-muted-foreground">{made.join(" · ")}</p>
        ) : null}
      </div>
      {next === null ? null : (
        <p className="text-sm" data-testid="plan-wizard-created-next">
          {next}
        </p>
      )}
      <div
        className="flex w-full flex-col gap-2"
        data-testid="plan-wizard-created-actions"
      >
        {placement === null ? null : (
          <Button asChild data-testid="plan-wizard-created-raids">
            <Link to="/dailies/raids">{t("planWizard.created.openRaids")}</Link>
          </Button>
        )}
        <Button
          asChild
          data-testid="plan-wizard-created-event"
          variant={placement === null ? "default" : "outline"}
        >
          <Link to={eventPath}>{t("planWizard.created.openEvent")}</Link>
        </Button>
        {projectId === null ? null : (
          <Button
            asChild
            data-testid="plan-wizard-created-project"
            variant="ghost"
          >
            <Link to={`/plan/goals?project=${projectId}`}>
              {t("planWizard.created.openProject")}
            </Link>
          </Button>
        )}
      </div>
    </div>
  )
}
