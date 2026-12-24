import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate } from "react-router"
import { useTranslation } from "react-i18next"
import { ArrowLeft } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"
import { Progress } from "@workspace/ui/components/progress"
import { Spinner } from "@workspace/ui/components/spinner"

import type {
  AscensionStep,
  LegendaryEventLaneId,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import { useAnalyticsActions } from "@/shared/analytics"
import { useTourPageSteps } from "@/shared/tour"

import { useShowPaidOptions } from "@/features/legendary-event-plan"

import { PLAN_WIZARD_STEPS } from "../../model/plan-wizard/plan-draft"
import {
  createAction,
  fileInto,
  needsProject,
  planWrites,
  writeCounts,
} from "../../model/plan-wizard/plan-create"
import type {
  PlanDestination,
  PlanWrites,
} from "../../model/plan-wizard/plan-create"
import { DraftNotice } from "./draft-notice"
import { PlanSummary } from "./plan-summary"
import {
  planSummaryFacts,
  showsFooterSummary,
} from "../../model/plan-wizard/plan-summary.model"
import type { DraftTeam } from "../../model/plan-wizard/plan-teams"
import {
  usePlanCreatedTutorial,
  usePlanWizardTutorial,
} from "./plan-wizard.tutorial"
import { PlanCreated } from "./plan-created"
import { ReviewStep } from "./review-step"
import { TargetStep } from "./target-step"
import { TeamsStep } from "./teams-step"
import { UpgradesStep } from "./upgrades-step"
import type { CreatedPlan } from "../../model/plan-wizard/plan-placement"
import { useGoalPlacement } from "../../model/plan-wizard/use-goal-placement"
import type { GoalPlacementState } from "../../model/plan-wizard/use-goal-placement"
import { usePlanCreate } from "../../model/plan-wizard/use-plan-create"
import { saveCreatedPlan } from "../../model/plan-wizard/created-plan-storage"
import type { CreatedPlanRecord } from "../../model/plan-wizard/created-plan-storage"
import {
  clearPlanDraft,
  dropWrittenTeams,
} from "../../model/plan-wizard/plan-draft-storage"
import type { PlanProjectTarget } from "../../model/plan-wizard/use-plan-create"
import {
  useDestinationChoice,
  usePlanDestination,
} from "../../model/plan-wizard/use-plan-destination"
import { usePlanDraft } from "../../model/plan-wizard/use-plan-draft"
import type { PlanSource } from "../../model/plan-wizard/use-plan-source"
import { usePlanSteps } from "../../model/plan-wizard/use-plan-steps"
import { useTargetChosenEvent } from "../../model/plan-wizard/use-target-chosen-event"

interface CreateSnapshot {
  writes: PlanWrites
  destination: PlanDestination | null
  projectTarget: PlanProjectTarget
  runs: readonly LegendaryEventRun[]
  teamName: (team: DraftTeam) => string
  placement: GoalPlacementState
  /** Each unit's goals that existed, in the plan's order. */
  units: { unitId: string; goalIds: readonly string[] }[]
  /** What the wizard starts from when it is opened again. */
  record: CreatedPlanRecord | null
}

export type PlanWizardEntry =
  "overview" | "plan" | "run" | "suggestions" | "home" | "link"

/** New teams are named by their display name, within the API's 60-character limit. */
const TEAM_NAME_MAX_LENGTH = 60

/**
 * The 1-click plan wizard (spec: four steps with a preview before anything is written): Target,
 * Upgrades, Teams, Review, then a finish screen. A stepper on the left from 768px, a "Step N of 4"
 * header and a progress bar below it, the plan summary, and a Back / Next footer at the bottom of
 * the window. The step is the `?step=` parameter, so the browser's Back and
 * Forward move between steps (spec: wizard step is kept in the URL). The draft is kept in the tab, so
 * leaving and coming back continues it; nothing is written until Create.
 */
export function PlanWizard({
  source,
  initialTarget,
  openedFrom = "link",
  onStartOver,
}: {
  source: Extract<PlanSource, { status: "ready" }>
  initialTarget: AscensionStep | null
  /** The entry point, for analytics. */
  openedFrom?: PlanWizardEntry
  /** Drops the draft and opens an empty one. */
  onStartOver: () => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const navigate = useNavigate()
  // Show paid options can change from the Legendary Event settings while the wizard is open.
  const paid = useShowPaidOptions()
  // The first Create freezes what is sent: creating goals and teams refreshes the reads the draft is
  // built from, so Retry failed resends exactly the first attempt's items.
  const [snapshot, setSnapshot] = useState<CreateSnapshot | null>(null)
  const destinationChoice = useDestinationChoice(source)
  const draft = usePlanDraft(
    source,
    initialTarget,
    paid.loading ? undefined : paid.showPaidOptions,
    snapshot !== null,
    destinationChoice.projectId
  )
  const create = usePlanCreate(source.event.id)
  const destination = usePlanDestination(
    source,
    draft.target,
    destinationChoice
  )
  const isMobile = useIsMobile()
  const [created, setCreated] = useState<CreatedPlan | null>(null)
  const {
    step,
    index,
    visited,
    setStep,
    previous: previousStep,
    next: nextStep,
  } = usePlanSteps(source.event.id, created !== null)
  const reportTarget = useTargetChosenEvent(source.event.id, draft)
  // The Teams step's lane (tabs on mobile), also set by the leftover-tokens link.
  const [lane, setLane] = useState<LegendaryEventLaneId>("alpha")
  const openTeams = (laneId: LegendaryEventLaneId) => {
    setLane(laneId)
    setStep("teams")
  }
  const wizardTour = usePlanWizardTutorial()
  const createdTour = usePlanCreatedTutorial()
  // The finish screen replaces everything the wizard's tour points at.
  useTourPageSteps(created ? createdTour : wizardTour)
  const { captureEvent } = useAnalyticsActions()
  const reported = useRef(false)
  useEffect(() => {
    if (reported.current) return
    reported.current = true
    captureEvent({
      type: "legendary_event_plan_wizard_opened",
      eventId: source.event.id,
      source: openedFrom,
    })
  }, [captureEvent, openedFrom, source.event.id])
  // Each step shown, once per visit to it: page views drop `?step=`, so this is how a funnel sees
  // which step loses players (LE audit 4, X1).
  const reportedStep = useRef<string | null>(null)
  useEffect(() => {
    if (created || reportedStep.current === step) return
    reportedStep.current = step
    captureEvent({
      type: "legendary_event_plan_wizard_step_viewed",
      eventId: source.event.id,
      step,
    })
  }, [captureEvent, created, source.event.id, step])
  const name = source.inputs.nameOf(source.event.id)
  const eventPath = `/legendary-events/${source.event.id}`

  const writes = useMemo(
    () =>
      planWrites({
        plan: source.inputs.plan,
        teams: draft.evaluation.teams,
        chains: draft.chains,
        runs: draft.runs,
        economy: draft.economy,
        projectGoalIds:
          destination.value?.kind === "existing"
            ? destination.value.goalIds
            : undefined,
      }),
    [
      source.inputs.plan,
      draft.evaluation,
      draft.chains,
      draft.runs,
      draft.economy,
      destination.value,
    ]
  )

  const placement = useGoalPlacement(
    draft.goals,
    destination.value?.kind === "existing" ? destination.value.projectId : null
  )
  const shownPlacement = snapshot?.placement ?? placement
  // Also without goals to file: the event's own project still gets the planned run and points.
  const destinationReady =
    !destination.loading &&
    (!needsProject(writes) || destination.value !== null)
  const runCreate = async () => {
    let frozen = snapshot
    if (!frozen) {
      if (!destinationReady) return
      const names = new Map(
        writes.lanes.flatMap((lane) =>
          [...lane.update, ...lane.create].map((team) => [
            team.key,
            draft.teamName(team.key).slice(0, TEAM_NAME_MAX_LENGTH),
          ])
        )
      )
      frozen = {
        writes,
        destination: fileInto(writes, destination.value),
        projectTarget: {
          run: draft.horizon,
          points:
            draft.chosenTarget?.kind === "points"
              ? draft.chosenTarget.points
              : null,
        },
        runs: draft.runs,
        teamName: (team) => names.get(team.key) ?? "",
        placement,
        units: draft.chains.map((chain) => ({
          unitId: chain.unitId,
          goalIds: chain.plannedGoalIds,
        })),
        record: draft.createdRecord(),
      }
      setSnapshot(frozen)
    }
    const { writes: sent, placement: placed, units, record, ...rest } = frozen
    const place = placed.status === "none" ? null : placed.placement
    const result = await create.run({
      ...rest,
      writes: sent,
      targetEventId: source.event.id,
      farmFirst: place === "first" ? units : null,
      onlyFailed: create.items.length > 0,
    })
    const { goals, existingGoals, teams } = writeCounts(sent)
    captureEvent({
      type: "legendary_event_plan_created",
      eventId: source.event.id,
      goals,
      existingGoals,
      teams,
      ok: result.ok,
      goalPlacement: place ?? "none",
      failedParts: result.failures.map((failure) => failure.part),
      failureReasons: result.failures.map((failure) => failure.reason),
    })
    if (!result.ok) {
      if (result.failures.every((failure) => failure.part !== "teams")) {
        dropWrittenTeams(source.event.id)
      }
      return
    }
    // The plan is written: a later visit starts a fresh draft (LE audit 4, W1).
    clearPlanDraft(source.event.id)
    const action = createAction(sent, place === "first")
    if (record) {
      saveCreatedPlan(source.event.id, source.inputs.roster, record)
    }
    // Done with nothing to write (LE audit 4, N3) just returns to the event.
    if (action === "done") {
      void navigate(eventPath)
      // The event page opens at its top: the wizard's scroll position would hide its title and
      // countdown (LE audit 3, O4).
      requestAnimationFrame(() => window.scrollTo({ top: 0 }))
      return
    }
    const startUnit = units[0]
    setCreated({
      action,
      goals,
      existingGoals,
      teams,
      placement: place,
      startWith:
        place === "first" && startUnit
          ? source.inputs.nameOf(startUnit.unitId)
          : null,
      readyDate:
        placed.status === "ready" ? placed[placed.placement].date : null,
      undated: placed.status === "ready" ? placed[placed.placement].undated : 0,
      projectId: result.projectId,
    })
  }

  const failed = create.items.some((item) => item.status === "failed")
  // Once Create has run, the draft is frozen: only Retry failed is left.
  const locked = create.running || snapshot !== null
  // Create waits until the chosen target's recommendations are final, or it would file a partial list.
  const exploring = !draft.targetSettled
  const shownWrites = snapshot?.writes ?? writes
  const counts = writeCounts(shownWrites)
  const createLabel = () => {
    const farmsFirst =
      shownPlacement.status !== "none" && shownPlacement.placement === "first"
    switch (createAction(shownWrites, farmsFirst)) {
      case "create": {
        const parts = [
          counts.goals > 0
            ? t("planWizard.counts.goals", { count: counts.goals })
            : null,
          counts.teams > 0
            ? t("planWizard.counts.teams", { count: counts.teams })
            : null,
        ].filter((part) => part !== null)
        return parts.length === 2
          ? t("planWizard.createBoth", { goals: parts[0], teams: parts[1] })
          : t("planWizard.createOne", { what: parts[0] })
      }
      case "addGoals":
        return t("planWizard.addGoals", { count: counts.existingGoals })
      case "farmFirst":
        return t("planWizard.farmFirst")
      case "saveRunInputs":
        return t("planWizard.saveRunInputs")
      case "removeTeams":
        return t("planWizard.create")
      case "done":
        return t("planWizard.done")
    }
  }
  const summary = (
    <PlanSummary
      draft={draft}
      // The Target step's cards carry the spare with every recommended upgrade; the summary's
      // kept-upgrades figure joins from the Upgrades step on, so Target shows one number (LE
      // audit 3, W2).
      hideCeiling={step === "target"}
      locked={locked}
      mobile={isMobile}
      onChangeTarget={() => setStep("target")}
      writes={shownWrites}
    />
  )

  if (created) return <PlanCreated eventPath={eventPath} plan={created} />
  return (
    // As tall as the page area, so the footer sits at the bottom of the window on a short step too.
    <div
      className="flex min-w-0 flex-1 flex-col gap-4"
      data-testid="plan-wizard"
    >
      {/* Phones hide the app's bottom navigation while the wizard is open: its own Back / Next
          bar takes that place (audit W1, mobile-layout.css). */}
      {isMobile ? <span data-hides-mobile-nav="" hidden /> : null}
      {/* No second title under the page header (audit W4): the step's heading is the first h2. */}
      {isMobile ? null : (
        <Link
          className="flex min-h-11 items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground pointer-fine:min-h-0"
          data-testid="plan-wizard-back"
          to={eventPath}
        >
          <ArrowLeft aria-hidden="true" className="size-icon" />
          {t("planWizard.leave")}
        </Link>
      )}
      <div
        className="flex flex-col gap-1.5 md:hidden"
        data-testid="plan-wizard-progress"
      >
        {/* One line and a thin bar on phones (audit W1, W2), with the way out as an icon at its
            start; the desktop stepper is the only step list. */}
        <div className="flex items-center gap-1">
          {isMobile ? (
            <IconButton
              asChild
              className="-ms-2"
              data-testid="plan-wizard-back"
              label={t("planWizard.leave")}
              variant="ghost"
            >
              <Link to={eventPath}>
                <ArrowLeft aria-hidden="true" />
              </Link>
            </IconButton>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {t("planWizard.progress", {
              step: index + 1,
              count: PLAN_WIZARD_STEPS.length,
              name: t(`planWizard.steps.${step}`),
            })}
          </p>
        </div>
        <Progress
          aria-label={t("planWizard.stepsLabel")}
          className="h-1"
          max={PLAN_WIZARD_STEPS.length}
          value={index + 1}
        />
      </div>
      {/* Below 1280px the stepper runs across the top, so the step keeps the width at 1024 with
          the app's sidebars open (LE audit 4, W2). */}
      <div className="flex min-w-0 flex-col gap-4 xl:flex-row xl:gap-6">
        <nav
          aria-label={t("planWizard.stepsLabel")}
          className="hidden md:flex md:flex-col md:gap-2 xl:w-48 xl:shrink-0"
          data-testid="plan-wizard-stepper"
        >
          <p className="hidden px-2 text-sm font-medium xl:block">
            {t("planWizard.title", { name })}
          </p>
          <ol className="flex flex-wrap gap-1 xl:flex-col">
            {PLAN_WIZARD_STEPS.map((entry, position) => (
              <li key={entry}>
                <Pressable
                  aria-current={entry === step ? "step" : undefined}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
                    // Selection is primary (ui-style-guide rule 5, audit W2).
                    entry === step
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-muted-foreground",
                    position > visited && "opacity-60"
                  )}
                  data-testid={`plan-wizard-step-${entry}`}
                  disabled={locked || position > visited}
                  onClick={() => setStep(entry)}
                >
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full border text-xs",
                      entry === step && "border-primary"
                    )}
                  >
                    {position + 1}
                  </span>
                  {t(`planWizard.steps.${entry}`)}
                </Pressable>
              </li>
            ))}
          </ol>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col gap-4 2xl:flex-row 2xl:items-start 2xl:gap-6">
          {isMobile ? null : summary}
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {locked ? null : (
              <DraftNotice
                onStartOver={onStartOver}
                onUpdate={source.update}
                restored={draft.restored}
              />
            )}
            {step === "target" ? (
              <TargetStep
                draft={draft}
                onChosen={reportTarget}
                source={source}
              />
            ) : null}
            {step === "upgrades" ? (
              <UpgradesStep
                draft={draft}
                onSkipTeams={() => setStep("review")}
              />
            ) : null}
            {step === "teams" ? (
              <TeamsStep draft={draft} lane={lane} onLaneChange={setLane} />
            ) : null}
            {step === "review" ? (
              <ReviewStep
                create={create}
                destination={destination}
                draft={draft}
                exploring={exploring}
                locked={locked}
                onOpenTeams={openTeams}
                onPlace={draft.goals.choose}
                placement={shownPlacement}
                source={source}
                writes={shownWrites}
              />
            ) : null}
          </div>
        </div>
      </div>
      <div
        className={cn(
          "sticky z-10 -mx-4 mt-auto -mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6",
          // The bottom navigation is hidden while the wizard is open (audit W1).
          "bottom-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        )}
        data-testid="plan-wizard-footer"
      >
        <Button
          disabled={!previousStep || locked}
          onClick={() => {
            if (previousStep) setStep(previousStep)
          }}
          variant="outline"
        >
          {t("planWizard.back")}
        </Button>
        {/* On a phone the summary gets its own row above Back / Create, so neither is cut off
            (LE audit 2, W4; ui-style-guide rule 8). Review leaves it out unless the target is out
            of reach (LE audit 3, W9). */}
        {isMobile &&
        showsFooterSummary(nextStep === undefined, planSummaryFacts(draft)) ? (
          <div
            className="order-first min-w-0 basis-full"
            data-testid="plan-wizard-footer-summary"
          >
            {summary}
          </div>
        ) : null}
        {nextStep === undefined ? (
          <Button
            data-testid="plan-wizard-create"
            disabled={
              create.running ||
              // Retry failed resends the frozen snapshot: it needs neither the search nor a
              // destination.
              (!snapshot &&
                (exploring ||
                  placement.status === "loading" ||
                  !destinationReady))
            }
            onClick={() => void runCreate()}
          >
            {create.running ? <Spinner data-icon="inline-start" /> : null}
            {create.running
              ? t("planWizard.creating")
              : failed
                ? t("planWizard.retryFailed")
                : createLabel()}
          </Button>
        ) : (
          <Button
            data-testid="plan-wizard-next"
            disabled={draft.target === null}
            onClick={() => setStep(nextStep)}
          >
            {t(`planWizard.nextStep.${nextStep}`)}
          </Button>
        )}
      </div>
    </div>
  )
}
