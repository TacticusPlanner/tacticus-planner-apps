import { useId } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  ArrowRight,
  Check,
  CircleDashed,
  Minus,
  Pencil,
  Plus,
  X,
} from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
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

import { useTeamDisplayName } from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { numberFormat } from "@/shared/lib"
import { CompactProgression, EntityIcon, RankBadge } from "@/shared/ui"

import { stepAt } from "../../model/plan-wizard/plan-ceiling"
import { needsProject, writeCounts } from "../../model/plan-wizard/plan-create"
import type { PlanWrites } from "../../model/plan-wizard/plan-create"
import type { UnitGoalChain } from "../../model/plan-wizard/plan-draft"
import {
  chainChange,
  teamNameSaysLane,
} from "../../model/plan-wizard/review-step.model"
import { runAssumptions } from "../../model/plan-wizard/target-step.model"
import type {
  CreateItem,
  usePlanCreate,
} from "../../model/plan-wizard/use-plan-create"
import { NEW_PROJECT } from "../../model/plan-wizard/use-plan-destination"
import type { PlanDestinationState } from "../../model/plan-wizard/use-plan-destination"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"

const STATUS_ICON = { pending: CircleDashed, done: Check, failed: X } as const

/**
 * Step 5 (spec: review lists every write by name): the project the goals go to, then Goals, Teams
 * and Run inputs cards (each says Nothing to change when empty; team removals are named in
 * destructive styling, updates and creations by name), and the final verdict. After Create, every
 * item shows pending, done or failed; Retry failed resends only the failed ones.
 */
export function ReviewStep({
  draft,
  writes,
  destination,
  create,
  exploring,
  locked,
}: {
  draft: PlanDraft
  writes: PlanWrites
  /** Recommendations are still being explored: Create waits. */
  exploring: boolean
  /** Create has run: the destination is fixed. */
  locked: boolean
  destination: PlanDestinationState
  create: ReturnType<typeof usePlanCreate>
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const selectId = useId()
  const nameId = useId()
  const filesGoals = needsProject(writes)
  const { chosenTarget, evaluation } = draft
  const ceiling = evaluation.ceiling ?? 0
  // The plan's points with today's roster (the event page's figure until the upgrades are done).
  const base = draft.baseCeiling ?? ceiling
  const upgradesCounted = ceiling > base
  const todayStep = stepAt(draft.targets, base)
  const lastRun = draft.horizon
  const nameOf = draft.inputs.nameOf
  const displayName = useTeamDisplayName()
  // The name the Teams step showed, so a lane-default name ("alpha") reads as its objectives.
  const storedName = (teamId: string) => {
    const removed = draft.removedTeams.get(teamId)
    if (removed) return removed.name
    const team = draft.inputs.plan.teams.find((entry) => entry.id === teamId)
    return team
      ? displayName(
          team,
          draft.inputs.event[team.laneId],
          draft.inputs.plan.teams
        )
      : ""
  }
  const changedRuns = new Set(writes.runs.map((entry) => entry.run))
  const runLines = runAssumptions(
    draft.inputs.event,
    draft.economy,
    draft.runs.filter((run) => changedRuns.has(run))
  )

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
      <h2 className="text-lg font-semibold">
        {t("planWizard.review.heading")}
      </h2>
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

      <div className="grid gap-3 md:grid-cols-3">
        <Group
          testId="plan-wizard-review-goals"
          title={t("planWizard.review.goals")}
        >
          {!filesGoals ? (
            <Empty text={t("planWizard.review.nothing")} />
          ) : (
            writes.goals.map((chain) => (
              <li data-testid="plan-wizard-review-goal" key={chain.unitId}>
                <UnitName name={nameOf(chain.unitId)} unitId={chain.unitId} />
                <ChainChangeLine chain={chain} />
              </li>
            ))
          )}
          {writes.existingGoals.length > 0 ? (
            <li
              className="flex flex-col gap-1 text-muted-foreground"
              data-testid="plan-wizard-review-existing-goals"
            >
              {t("planWizard.review.existingGoals")}
              <span className="flex flex-wrap gap-x-3 gap-y-1 text-foreground">
                {writes.existingGoals.map(({ unitId }) => (
                  <UnitName
                    key={unitId}
                    name={nameOf(unitId)}
                    unitId={unitId}
                  />
                ))}
              </span>
            </li>
          ) : null}
        </Group>

        <Group
          testId="plan-wizard-review-teams"
          title={t("planWizard.review.teams")}
        >
          {writes.lanes.length === 0 ? (
            <Empty text={t("planWizard.review.nothing")} />
          ) : (
            writes.lanes.flatMap((lane) => {
              const laneName = t(`lanes.${lane.laneId}`)
              // A lane-default name already starts with its lane: no "in Alpha" after it (LE
              // audit 2, W6).
              const line = (
                key: "removeTeam" | "updateTeam" | "createTeam",
                name: string
              ) =>
                teamNameSaysLane(name, laneName)
                  ? t(`planWizard.review.${key}Named`, { name })
                  : t(`planWizard.review.${key}`, { name, lane: laneName })
              return [
                ...lane.remove.map((teamId) => (
                  <Line
                    destructive
                    icon={Minus}
                    key={`remove:${teamId}`}
                    testId="plan-wizard-review-remove"
                    text={line("removeTeam", storedName(teamId))}
                  />
                )),
                ...lane.update.map((team) => (
                  <Line
                    icon={Pencil}
                    key={`update:${team.key}`}
                    testId="plan-wizard-review-update"
                    text={line("updateTeam", draft.teamName(team.key))}
                  />
                )),
                ...lane.create.map((team) => (
                  <Line
                    icon={Plus}
                    key={`create:${team.key}`}
                    testId="plan-wizard-review-create"
                    text={line("createTeam", draft.teamName(team.key))}
                  />
                )),
              ]
            })
          )}
        </Group>

        <Group
          testId="plan-wizard-review-runs"
          title={t("planWizard.review.runs")}
        >
          {runLines.length === 0 ? (
            <Empty text={t("planWizard.review.nothing")} />
          ) : (
            <>
              {runLines.map((entry) => (
                <li key={entry.run}>
                  {[
                    t("planWizard.assumptions.run", {
                      run: entry.run,
                      missions: number.format(entry.missions),
                      of: number.format(entry.of),
                    }),
                    ...(entry.bundle
                      ? [t("planWizard.assumptions.bundle")]
                      : []),
                  ].join(" · ")}
                </li>
              ))}
            </>
          )}
        </Group>
      </div>

      {chosenTarget?.kind === "points" ? (
        <div className="flex flex-col gap-1" data-testid="plan-wizard-final">
          <p className="font-medium" data-testid="plan-wizard-final-verdict">
            {ceiling >= chosenTarget.points
              ? t(
                  upgradesCounted
                    ? "planWizard.review.finalOnceDone"
                    : "planWizard.review.final",
                  {
                    run: lastRun,
                    step: t(`outlook.steps.${chosenTarget.step}`),
                    points: number.format(ceiling - chosenTarget.points),
                  }
                )
              : t("planWizard.review.finalShort", {
                  run: lastRun,
                  step: t(`outlook.steps.${chosenTarget.step}`),
                  points: number.format(chosenTarget.points - ceiling),
                })}
          </p>
          {upgradesCounted ? (
            // Both outcomes lead (LE audit 4, N2): the event page shows today's roster until the
            // counted upgrades are done, so the second line is what it says right after Create.
            <p className="font-medium" data-testid="plan-wizard-final-today">
              {todayStep === null
                ? t("planWizard.review.todayNone", {
                    points: number.format(base),
                  })
                : t("planWizard.review.today", {
                    step: t(`outlook.steps.${todayStep}`),
                    points: number.format(base),
                  })}
            </p>
          ) : null}
          {upgradesCounted ? (
            // Shown while any counted upgrade is not done, also on Refine plan once its goals
            // exist (LE audit 4, N3).
            <p
              className="text-sm text-muted-foreground"
              data-testid="plan-wizard-final-goals-caveat"
            >
              {writes.goals.length > 0
                ? t("planWizard.review.goalsCaveat", {
                    count: writeCounts(writes).goals,
                  })
                : t("planWizard.review.upgradesCaveat")}
            </p>
          ) : null}
        </div>
      ) : null}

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

/** A unit's portrait and name (audit W10). */
function UnitName({ unitId, name }: { unitId: string; name: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-medium">
      <EntityIcon
        alt=""
        className="rounded-full"
        size="icon"
        src={characterIcon(unitId as UnitId)}
      />
      {name}
    </span>
  )
}

/** The unit's goals as where it is now and where it ends: "Diamond I → Diamond III". */
function ChainChangeLine({ chain }: { chain: UnitGoalChain }) {
  const { t } = useTranslation("legendaryEvents")
  const { unlocks, stars, rank } = chainChange(chain)
  const arrow = (
    <ArrowRight
      aria-hidden="true"
      className="size-icon-sm shrink-0 text-muted-foreground"
    />
  )
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {unlocks ? <span>{t("planWizard.review.unlock")}</span> : null}
      {stars ? (
        <span className="inline-flex flex-wrap items-center gap-1">
          {stars.from ? <CompactProgression value={stars.from} /> : null}
          {arrow}
          <CompactProgression value={stars.to} />
        </span>
      ) : null}
      {rank ? (
        <span className="inline-flex flex-wrap items-center gap-1">
          {rank.from ? <RankBadge rank={rank.from} /> : null}
          {arrow}
          <RankBadge rank={rank.to} />
        </span>
      ) : null}
    </span>
  )
}

function Group({
  title,
  testId,
  children,
}: {
  title: string
  testId: string
  children: ReactNode
}) {
  return (
    <div
      className="flex flex-col gap-1.5 rounded-xl border p-3"
      data-testid={testId}
    >
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="flex flex-col gap-1 text-sm">{children}</ul>
    </div>
  )
}

function Line({
  icon: Icon,
  text,
  testId,
  destructive = false,
}: {
  icon: typeof Plus
  text: string
  testId: string
  destructive?: boolean
}) {
  return (
    <li
      className={cn(
        "flex items-start gap-1.5",
        destructive && "text-destructive"
      )}
      data-testid={testId}
    >
      <Icon aria-hidden="true" className="size-icon shrink-0" />
      <span>{text}</span>
    </li>
  )
}

function Empty({ text }: { text: string }) {
  return <li className="text-muted-foreground">{text}</li>
}
