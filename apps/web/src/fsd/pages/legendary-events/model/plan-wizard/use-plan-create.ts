import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useQueryClient } from "@tanstack/react-query"

import {
  createCombinedGoals,
  goalOrderConflict,
  goalQueries,
  inFlightInGlobalOrder,
  MAX_GOALS_PER_TYPE,
  updateGoalOrder,
} from "@/entities/goal"
import {
  createLegendaryEventTeam,
  deleteLegendaryEventTeam,
  rememberTeamOrigin,
  teamDepthForRun,
  updateLegendaryEventTeam,
  updateLegendaryEventRunInputs,
  usePlanWriteQueue,
} from "@/entities/legendary-event"
import type {
  LegendaryEventPlan,
  LegendaryEventRun,
  LegendaryEventTeam,
} from "@/entities/legendary-event"
import {
  changeProjectMembership,
  createProject,
  MAX_PROJECTS,
  newProjectColorFromCache,
  projectQueries,
  updateProject,
} from "@/entities/project"
import type { ProjectTarget } from "@/entities/project"
import { assertLaneHasRoom } from "@/features/legendary-event-plan"
import { ApiError } from "@/shared/api"

import {
  NoProjectError,
  PlanChangedError,
  createFailureReason,
} from "./create-failure"
import type { CreateFailureReason } from "./create-failure"
import { chainGoalSpecs } from "./plan-create"
import type { PlanDestination, PlanWrites } from "./plan-create"
import { memberKey } from "./plan-teams"
import type { DraftTeam } from "./plan-teams"

export type CreateItemStatus = "pending" | "done" | "failed"

/** One line of the creation checklist (spec: each item shows pending, done or failed). */
export interface CreateItem {
  key: string
  kind: "project" | "existingGoals" | "goals" | "goalOrder" | "teams" | "runs"
  /** The unit (goals) or lane (teams) the item is about. */
  subject?: string
  status: CreateItemStatus
  error?: string
}

/** The parts of Create that failed and why, as the analytics event reports them. */
export interface CreateFailure {
  part: CreateItem["kind"]
  reason: CreateFailureReason
}

const errorText = (error: unknown) =>
  error instanceof ApiError || error instanceof Error ? error.message : ""

const sortedObjectives = (indexes: readonly number[]) =>
  indexes.toSorted((a, b) => a - b)

/** The first plan run's depth fields of a team write: the depth the user set, else none. */
function firstRunDepth(team: DraftTeam, runs: readonly LegendaryEventRun[]) {
  const depth = team.depthOverride ?? null
  return {
    run: runs[0] ?? 1,
    expectedBattleClears: depth,
    expectedBattleClearsSource: depth === null ? null : ("manual" as const),
  }
}

/** Saves the depth the user set in the wizard as the manual depth of every plan run that does not
 *  hold it yet (a retry skips the runs already written). */
async function writeDepthOverride(
  eventId: string,
  base: LegendaryEventPlan,
  teamId: string,
  team: DraftTeam,
  runs: readonly LegendaryEventRun[]
): Promise<LegendaryEventPlan> {
  const depth = team.depthOverride
  if (depth == null) return base
  let plan = base
  for (const run of runs) {
    const stored = plan.teams.find((entry) => entry.id === teamId)
    if (!stored) return plan
    const recorded = teamDepthForRun(stored, run)
    if (
      recorded?.expectedBattleClears === depth &&
      recorded.expectedBattleClearsSource === "manual"
    ) {
      continue
    }
    plan = await updateLegendaryEventTeam(eventId, teamId, {
      name: stored.name,
      memberUnitIds: stored.memberUnitIds,
      reserveUnitId: stored.reserveUnitId,
      objectiveIndexes: stored.objectiveIndexes,
      expectedRevision: plan.revision,
      run,
      expectedBattleClears: depth,
      expectedBattleClearsSource: "manual",
    })
  }
  return plan
}

/** Sends one lane's removals, updates and new teams in order, each on the revision the previous
 *  returned. */
export async function writeLane(
  eventId: string,
  base: LegendaryEventPlan,
  lane: PlanWrites["lanes"][number],
  runs: readonly LegendaryEventRun[],
  teamName: (team: DraftTeam) => string
): Promise<LegendaryEventPlan> {
  let plan = base
  // A retry skips what an earlier attempt already wrote.
  for (const teamId of lane.remove) {
    if (plan.teams.every((team) => !(team.id === teamId))) continue
    plan = await deleteLegendaryEventTeam(eventId, teamId, plan.revision)
  }
  for (const team of lane.update) {
    const name = teamName(team)
    const objectives = sortedObjectives(team.objectiveIndexes)
    const stored = plan.teams.find((entry) => entry.id === team.storedId)
    if (!stored) continue
    if (
      stored.name !== name ||
      memberKey(stored.memberUnitIds) !== memberKey(team.memberUnitIds) ||
      stored.reserveUnitId !== team.reserveUnitId ||
      stored.objectiveIndexes.join() !== objectives.join()
    ) {
      // New members make the stored depth stale: it is left to the live estimate, like a new team,
      // unless the user set the depth in the wizard.
      plan = await updateLegendaryEventTeam(eventId, stored.id, {
        name,
        memberUnitIds: team.memberUnitIds,
        reserveUnitId: team.reserveUnitId,
        objectiveIndexes: objectives,
        expectedRevision: plan.revision,
        ...firstRunDepth(team, runs),
      })
    }
    plan = await writeDepthOverride(eventId, plan, stored.id, team, runs)
  }
  for (const team of lane.create) {
    const members = memberKey(team.memberUnitIds)
    const sameMembers = (entry: LegendaryEventTeam) =>
      entry.laneId === lane.laneId && memberKey(entry.memberUnitIds) === members
    const isNew = !plan.teams.some(sameMembers)
    if (isNew) {
      // The wizard writes past the shared editor, so it applies the editor's full-lane guard itself.
      assertLaneHasRoom(plan, lane.laneId)
      // The first plan run reads the live estimate; later runs are left unrecorded too, so a
      // projected depth that assumed upgrades never outlives goals that slipped (design D5). A depth
      // the user set in the wizard is saved for every plan run instead.
      plan = await createLegendaryEventTeam(eventId, {
        name: teamName(team),
        memberUnitIds: team.memberUnitIds,
        reserveUnitId: team.reserveUnitId,
        objectiveIndexes: sortedObjectives(team.objectiveIndexes),
        expectedRevision: plan.revision,
        laneId: lane.laneId,
        ...firstRunDepth(team, runs),
      })
    }
    const created = plan.teams.find(sameMembers)
    if (created) {
      // Remembered so deleting the team later can say the wizard made it (LE audit 4, X1).
      if (isNew) rememberTeamOrigin(eventId, created.id, "wizard")
      plan = await writeDepthOverride(eventId, plan, created.id, team, runs)
    }
  }
  return plan
}

/** The goals among `goalIds` that still exist. The wizard read them when it opened, and the API
 *  refuses the whole list when one of them has been deleted since. */
async function stillExisting(
  queryClient: ReturnType<typeof useQueryClient>,
  goalIds: readonly string[]
): Promise<string[]> {
  const list = await queryClient.query({
    ...goalQueries.list(false),
    staleTime: 0,
  })
  const existing = new Set(list.goals.map((goal) => goal.goalId))
  return goalIds.filter((goalId) => existing.has(goalId))
}

/** The run and points the wizard planned for: the project's target keeps them, so its deadline
 *  stays on that run once the run starts (LE audit 4, A2). */
export interface PlanProjectTarget {
  run: LegendaryEventRun
  points: number | null
}

/**
 * Points an existing project the wizard filed into at the planned run, when it targets this event
 * or nothing (a project aimed at another event keeps its target). Best effort: the goals and teams
 * are what Create promises; a failed target write leaves the project as it was.
 */
async function aimExistingProject(
  queryClient: ReturnType<typeof useQueryClient>,
  projectId: string,
  target: ProjectTarget
) {
  // A fresh read: a cached revision (edited on another device) would fail the write's check.
  const list = await queryClient
    .query({ ...projectQueries.list(), staleTime: 0 })
    .catch(() => null)
  const project = list?.projects.find((entry) => entry.projectId === projectId)
  if (!project || project.isDefault) return
  const current = project.target
  if (current && current.eventId !== target.eventId) return
  if (current?.run === target.run && current.points === target.points) return
  await updateProject(projectId, {
    name: project.name,
    description: project.description,
    color: project.color,
    status: project.status,
    revision: project.revision,
    target,
  }).catch(() => null)
}

/**
 * Moves the plan's goals to the top of the account's order, in `goalIds`' order. Each try reads the
 * order afresh, since the goals were just created; one that changed meanwhile is read once more.
 */
async function farmGoalsFirst(
  queryClient: ReturnType<typeof useQueryClient>,
  goalIds: readonly string[]
) {
  const move = async () => {
    const list = await queryClient.query({
      ...goalQueries.list(false),
      staleTime: 0,
    })
    const order = inFlightInGlobalOrder(list.goals).map((goal) => goal.goalId)
    const inPlan = goalIds.filter((goalId) => order.includes(goalId))
    // The plan's own order, not the one its goals had among the others.
    const block = [
      ...inPlan,
      ...order.filter((goalId) => !inPlan.includes(goalId)),
    ]
    if (block.every((goalId, at) => goalId === order[at])) return
    await updateGoalOrder(block, list.orderRevision)
  }
  try {
    await move()
  } catch (error) {
    if (!goalOrderConflict(error)) throw error
    await move()
  }
}

/**
 * Create (spec: creation files goals in a project targeting the event): the project when new, each
 * unit's goals in one combined creation into it, the goals moved to the top when they are farmed
 * first, each lane's team writes through the plan's write
 * queue, then the edited run inputs. Every item reports its own result; Retry resends only the
 * failed ones. Nothing is rolled back.
 */
export function usePlanCreate(eventId: string) {
  const { t } = useTranslation(["common", "legendaryEvents"])
  const queryClient = useQueryClient()
  const { enqueue } = usePlanWriteQueue(eventId)
  const [items, setItems] = useState<CreateItem[]>([])
  const [running, setRunning] = useState(false)
  const projectId = useRef<string | null>(null)
  /** The goals made for each unit, kept for a retry's order. */
  const createdGoalIds = useRef(new Map<string, string[]>())

  const setStatus = (key: string, status: CreateItemStatus, error?: string) =>
    setItems((current) =>
      current.map((item) =>
        item.key === key ? { ...item, status, error } : item
      )
    )

  // The causes with a fixed name read as translated copy; the rest keep the server's text.
  const failureText = (error: unknown, reason: CreateFailureReason) => {
    switch (reason) {
      case "goalLimit":
        return t("goals.limits.goalLimitReachedGeneric", {
          max: MAX_GOALS_PER_TYPE,
        })
      case "projectLimit":
        return t("goals.limits.projectLimitReached", { max: MAX_PROJECTS })
      case "planChanged":
      case "noProject":
      case "network":
      case "server":
        return t(`legendaryEvents:planWizard.review.failures.${reason}`)
      default:
        return errorText(error)
    }
  }

  /** One write through the plan's queue. The queue reports only an outcome, so the error behind it is
   *  kept for the failure's reason. */
  const saved = async (
    send: (base: LegendaryEventPlan) => Promise<LegendaryEventPlan>
  ) => {
    let cause: unknown
    const outcome = await enqueue({
      send: async (base) => {
        try {
          return await send(base)
        } catch (error) {
          cause = error
          throw error
        }
      },
    })
    if (outcome === "saved") return
    if (outcome === "conflict") throw new PlanChangedError()
    throw cause instanceof Error ? cause : new Error(outcome)
  }

  const run = async ({
    writes,
    destination,
    targetEventId,
    projectTarget,
    runs,
    teamName,
    farmFirst,
    onlyFailed,
  }: {
    writes: PlanWrites
    /** Null when there is no goal to file: no project is made. */
    destination: PlanDestination | null
    targetEventId: string
    projectTarget: PlanProjectTarget
    runs: readonly LegendaryEventRun[]
    teamName: (team: DraftTeam) => string
    /** Each unit's existing goals, in the order the plan farms them, when they go before the
     *  player's other goals; null leaves the order as it is. */
    farmFirst: readonly { unitId: string; goalIds: readonly string[] }[] | null
    onlyFailed: boolean
  }): Promise<{
    ok: boolean
    projectId: string | null
    failures: CreateFailure[]
  }> => {
    const existingGoalIds = writes.existingGoals.flatMap(
      (entry) => entry.goalIds
    )
    const planned: CreateItem[] = [
      ...(destination?.kind === "new"
        ? [
            {
              key: "project",
              kind: "project" as const,
              status: "pending" as const,
            },
          ]
        : []),
      ...(existingGoalIds.length > 0
        ? [
            {
              key: "existingGoals",
              kind: "existingGoals" as const,
              status: "pending" as const,
            },
          ]
        : []),
      ...writes.goals.map((chain) => ({
        key: `goals:${chain.unitId}`,
        kind: "goals" as const,
        subject: chain.unitId,
        status: "pending" as const,
      })),
      ...(farmFirst
        ? [
            {
              key: "goalOrder",
              kind: "goalOrder" as const,
              status: "pending" as const,
            },
          ]
        : []),
      ...writes.lanes.map((lane) => ({
        key: `teams:${lane.laneId}`,
        kind: "teams" as const,
        subject: lane.laneId,
        status: "pending" as const,
      })),
      ...(writes.runs.length > 0
        ? [{ key: "runs", kind: "runs" as const, status: "pending" as const }]
        : []),
    ]
    const previous = new Map(items.map((item) => [item.key, item.status]))
    const todo = new Set(
      planned
        // The order is set again with every retry: a goal it brings goes to the end.
        .filter(
          (item) =>
            !onlyFailed ||
            item.kind === "goalOrder" ||
            previous.get(item.key) !== "done"
        )
        .map((item) => item.key)
    )
    setItems(
      planned.map((item) =>
        todo.has(item.key) ? item : { ...item, status: "done" }
      )
    )
    setRunning(true)
    const failures: CreateFailure[] = []
    const kindOf = new Map(planned.map((item) => [item.key, item.kind]))
    const attempt = async (key: string, send: () => Promise<unknown>) => {
      const part = kindOf.get(key)
      if (!part || !todo.has(key)) return true
      try {
        await send()
        setStatus(key, "done")
        return true
      } catch (error) {
        const reason = createFailureReason(error)
        setStatus(key, "failed", failureText(error, reason))
        failures.push({ part, reason })
        return false
      }
    }

    const target: ProjectTarget = {
      kind: "legendaryEvent",
      eventId: targetEventId,
      run: projectTarget.run,
      points: projectTarget.points,
    }
    if (destination?.kind === "existing") {
      projectId.current = destination.projectId
      if (!onlyFailed) {
        await aimExistingProject(queryClient, destination.projectId, target)
      }
    }
    await attempt("project", async () => {
      const project = await createProject({
        name: destination?.kind === "new" ? destination.name : "",
        description: null,
        color: newProjectColorFromCache(queryClient),
        target,
      })
      projectId.current = project.projectId
    })
    // Without its project a goal is not created: it would land in the default one.
    const intoProject =
      (send: (projectId: string) => Promise<unknown>) => () =>
        projectId.current === null
          ? Promise.reject(new NoProjectError())
          : send(projectId.current)
    await attempt(
      "existingGoals",
      intoProject(async (id) => {
        const goalIds = await stillExisting(queryClient, existingGoalIds)
        await changeProjectMembership(
          id,
          destination?.kind === "existing" ? destination.goalIds : [],
          (current) => [...current, ...goalIds]
        )
      })
    )
    for (const chain of writes.goals) {
      await attempt(
        `goals:${chain.unitId}`,
        intoProject(async (id) => {
          const { goals } = await createCombinedGoals({
            entityType: "Character",
            entityId: chain.unitId,
            projects: [{ projectId: id }],
            goals: chainGoalSpecs(chain),
          })
          createdGoalIds.current.set(
            chain.unitId,
            goals.map((goal) => goal.goalId)
          )
        })
      )
    }
    await attempt("goalOrder", () =>
      farmGoalsFirst(
        queryClient,
        (farmFirst ?? []).flatMap(({ unitId, goalIds }) => [
          ...goalIds,
          ...(createdGoalIds.current.get(unitId) ?? []),
        ])
      )
    )
    void queryClient.invalidateQueries({ queryKey: goalQueries.lists() })
    // The wizard's project gained the new goals (its `goalIds`).
    void queryClient.invalidateQueries({
      queryKey: projectQueries.list().queryKey,
    })

    for (const lane of writes.lanes) {
      await attempt(`teams:${lane.laneId}`, async () => {
        await saved((base) => writeLane(eventId, base, lane, runs, teamName))
      })
    }
    await attempt("runs", async () => {
      for (const entry of writes.runs) {
        await saved((base) =>
          updateLegendaryEventRunInputs(eventId, entry.run, {
            expectedRevision: base.revision,
            ...entry.values,
          })
        )
      }
    })
    setRunning(false)
    return { ok: failures.length === 0, projectId: projectId.current, failures }
  }

  return { items, running, run }
}
