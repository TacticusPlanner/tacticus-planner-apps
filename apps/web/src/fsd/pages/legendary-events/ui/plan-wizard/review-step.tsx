import { useId } from "react"
import { useTranslation } from "react-i18next"
import { Check, CircleDashed, X } from "lucide-react"
import { Input } from "@workspace/ui/components/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Label } from "@workspace/ui/components/label"
import { cn } from "@workspace/ui/lib/utils"

import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { daysUntil } from "@/shared/lib"

import { needsProject } from "../../model/plan-wizard/plan-create"
import type { PlanWrites } from "../../model/plan-wizard/plan-create"
import type { GoalPlacement } from "../../model/plan-wizard/plan-placement"
import type { GoalPlacementState } from "../../model/plan-wizard/use-goal-placement"
import type {
  CreateItem,
  usePlanCreate,
} from "../../model/plan-wizard/use-plan-create"
import { NEW_PROJECT } from "../../model/plan-wizard/use-plan-destination"
import type { PlanDestinationState } from "../../model/plan-wizard/use-plan-destination"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import type { PlanSource } from "../../model/plan-wizard/use-plan-source"
import { GoalPlacementChoice } from "./goal-placement-choice"
import { PlanForecast } from "./plan-forecast"
import { ReviewSummary } from "./review-summary"

const STATUS_ICON = { pending: CircleDashed, done: Check, failed: X } as const

/**
 * Step 4 (spec: review lists every write by name): the plan on one card, when its goals are farmed,
 * the project they go to, then the run forecast and the token plan. After Create, every item shows
 * pending, done or failed; Retry failed resends only the failed ones.
 */
export function ReviewStep({
  draft,
  source,
  writes,
  destination,
  create,
  placement,
  onPlace,
  onOpenTeams,
  exploring,
  locked,
}: {
  draft: PlanDraft
  source: Extract<PlanSource, { status: "ready" }>
  writes: PlanWrites
  /** Recommendations are still being explored: Create waits. */
  exploring: boolean
  /** Create has run: the destination and the placement are fixed. */
  locked: boolean
  destination: PlanDestinationState
  create: ReturnType<typeof usePlanCreate>
  placement: GoalPlacementState
  onPlace: (placement: GoalPlacement) => void
  onOpenTeams: (laneId: LegendaryEventLaneId) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const selectId = useId()
  const nameId = useId()
  const filesGoals = needsProject(writes)
  const nameOf = draft.inputs.nameOf
  // The goals farmed first go in the plan's order.
  const startWith = draft.chains[0]
  const outcome =
    placement.status === "ready" ? placement[placement.placement] : null
  const readyDate = outcome?.date ?? null

  const itemLabel = (item: CreateItem) => {
    switch (item.kind) {
      case "project":
        return t("planWizard.review.items.project")
      case "existingGoals":
        return t("planWizard.review.items.existingGoals")
      case "goals":
        return t("planWizard.review.items.goals", {
          name: nameOf(item.subject ?? ""),
        })
      case "goalOrder":
        return t("planWizard.review.items.goalOrder")
      case "teams":
        return t("planWizard.review.items.teams", {
          lane: t(`lanes.${item.subject as LegendaryEventLaneId}`),
        })
      case "runs":
        return t("planWizard.review.items.runs")
    }
  }

  return (
    <section className="flex flex-col gap-5" data-testid="plan-wizard-review">
      <h2 className="text-lg font-semibold">{t("planWizard.steps.review")}</h2>
      <ReviewSummary
        draft={draft}
        goalDays={readyDate === null ? null : daysUntil(readyDate)}
        late={
          outcome !== null &&
          (outcome.undated > 0 || outcome.fit?.fits === false)
        }
        writes={writes}
      />
      <GoalPlacementChoice
        locked={locked}
        onChoose={onPlace}
        run={draft.horizon}
        state={placement}
      />
      {filesGoals || destination.linked.length > 0 ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={selectId}>{t("planWizard.review.project")}</Label>
          {/* The shared Select (audit W3), with New project as its last item. */}
          <Select
            disabled={destination.loading || locked}
            onValueChange={destination.select}
            value={destination.selected}
          >
            <SelectTrigger
              className="w-full sm:w-80"
              data-testid="plan-wizard-destination"
              id={selectId}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {destination.linked.map((project) => (
                <SelectItem key={project.projectId} value={project.projectId}>
                  {project.name}
                </SelectItem>
              ))}
              <SelectItem value={NEW_PROJECT}>
                {t("planWizard.review.newProject")}
              </SelectItem>
            </SelectContent>
          </Select>
          {destination.selected === NEW_PROJECT && filesGoals ? (
            // A visible label and the select's width (LE audit 2, W8).
            <div className="mt-2 flex flex-col gap-2">
              <Label htmlFor={nameId}>
                {t("planWizard.review.newProjectNameLabel")}
              </Label>
              <Input
                className="w-full sm:w-80"
                data-testid="plan-wizard-project-name"
                disabled={locked}
                id={nameId}
                onChange={(event) => destination.rename(event.target.value)}
                value={destination.newName}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      {destination.selected === NEW_PROJECT && !filesGoals ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="plan-wizard-no-project"
        >
          {t("planWizard.review.noProject")}
        </p>
      ) : null}

      {placement.status !== "none" &&
      placement.placement === "first" &&
      startWith !== undefined ? (
        <p className="text-sm" data-testid="plan-wizard-review-next">
          {t("planWizard.review.afterCreate", {
            name: nameOf(startWith.unitId),
          })}
        </p>
      ) : null}

      <PlanForecast
        draft={draft}
        onOpenTeams={locked ? undefined : onOpenTeams}
        source={source}
      />

      {exploring ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="plan-wizard-review-exploring"
          role="status"
        >
          {t("planWizard.upgrades.running")}
        </p>
      ) : null}

      {create.items.length > 0 ? (
        <ul
          className="flex flex-col gap-1.5"
          data-testid="plan-wizard-create-items"
        >
          {create.items.map((item) => {
            const Icon = STATUS_ICON[item.status]
            return (
              <li
                className={cn(
                  "flex items-start gap-2 text-sm",
                  item.status === "failed" && "text-destructive"
                )}
                data-status={item.status}
                data-testid="plan-wizard-create-item"
                key={item.key}
              >
                <Icon aria-hidden="true" className="size-icon shrink-0" />
                <span className="flex flex-col">
                  <span>
                    {itemLabel(item)}
                    <span className="sr-only">
                      {` ${t(`planWizard.review.status.${item.status}`)}`}
                    </span>
                  </span>
                  {item.error ? (
                    <span className="text-xs">{item.error}</span>
                  ) : null}
                </span>
              </li>
            )
          })}
        </ul>
      ) : null}
    </section>
  )
}
