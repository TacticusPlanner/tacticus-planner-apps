import { useMemo, useState } from "react"
import { useIsAuthenticated } from "@azure/msal-react"

import {
  LEGENDARY_EVENT_LANE_IDS,
  buildLanePointsModel,
  buildMasterTable,
  buildSyncedLaneProgress,
  laneEstimateConfig,
  laneThresholdPowers,
  resolveLegendaryEventRunsAt,
  unitHordeMultiplier,
  useClearEstimateConfig,
  useLegendaryEvent,
  useLegendaryEventBattles,
  useLegendaryEventProgress,
  useLegendaryEventRoster,
  useLegendaryEventSyncTimes,
  useLegendaryEventUnits,
  useLegendaryEvents,
  usePlanWriteQueue,
  legendaryEventRunDates,
} from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventLifecycle,
  LegendaryEventGoalTarget,
  LegendaryEventRunDates,
} from "@/entities/legendary-event"
import { useLegendaryEventGoalTargets } from "@/features/legendary-event-goals"
import { useShowPaidOptions } from "@/features/legendary-event-plan"
import { useTokenMissionsSource } from "@/features/legendary-event-tokens"
import type { TokenPlanMissionsSource } from "@/features/legendary-event-tokens"
import { useLocalDataRefreshing } from "@/shared/local-data"
import { usePlayerDataStatus } from "@/shared/player-data-status"
import { useUnitName } from "@/shared/unit-name"
import { useUnitPowerContext } from "@/shared/unit-power"

import { stepTargets } from "./plan-ceiling"
import type { PlanInputs } from "./plan-inputs"

// One instance: the draft keys its upgrade exploration on the goal targets.
const NO_GOAL_TARGETS: ReadonlyMap<string, LegendaryEventGoalTarget> = new Map()

const sameLifecycle = (
  a: LegendaryEventLifecycle | undefined,
  b: LegendaryEventLifecycle | undefined
) =>
  a?.state === b?.state &&
  a?.runStartMs === b?.runStartMs &&
  a?.runEndMs === b?.runEndMs

/** What the wizard plans from, by data state (spec: wizard data states are distinct). */
export type PlanSource =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  /** The event id is not in the catalog. */
  | { status: "missing" }
  | { status: "signedOut" }
  /** The first roster sync is still running: planning now would plan an empty roster. */
  | { status: "syncing" }
  /** No roster has ever synced and none is on its way. */
  | { status: "notSynced"; event: LegendaryEvent }
  /** The event is archived or finished: nothing to plan. */
  | { status: "finished"; event: LegendaryEvent }
  | {
      status: "noEstimates"
      event: LegendaryEvent
      /** The datasets clear estimates need that are missing. */
      missing: ("unitPower" | "hordeModeTiers")[]
    }
  /** The event unit has no step left to reach, or the event has no reward ladder. */
  | {
      status: "nothingToReach"
      event: LegendaryEvent
      reason: "fullyAscended" | "noLadder"
    }
  | {
      status: "ready"
      event: LegendaryEvent
      inputs: PlanInputs
      runDates: LegendaryEventRunDates
      masterTotal: (unitId: string) => number
      hordeMultiplier: (unitId: string) => number
      goalTargets: ReadonlyMap<string, LegendaryEventGoalTarget>
      /** What the Runs and tokens step's Missions order reads; absent until its reads are in. */
      missions?: TokenPlanMissionsSource
      /** Set once a sync brought a newer roster or progress than the plan uses: plans again on it. */
      update?: () => void
    }

function useAllowedUnitIds(event: LegendaryEvent | undefined) {
  return useMemo(
    () =>
      new Set(
        event
          ? LEGENDARY_EVENT_LANE_IDS.flatMap(
              (laneId) => event[laneId].availableUnitIds
            )
          : []
      ),
    [event]
  )
}

/**
 * Every read the 1-click plan needs (catalog event and events, synced progress and roster, unit
 * power, battles, the stored plan, goal targets), gathered into the generation's inputs once they
 * have settled. The clock is frozen when the wizard opens so the plan does not regenerate every
 * minute. A later sync does not restart the plan either: it offers `update`.
 */
export function usePlanSource(eventId: string): PlanSource {
  const isAuthenticated = useIsAuthenticated()
  const event = useLegendaryEvent(eventId)
  const events = useLegendaryEvents()
  const progress = useLegendaryEventProgress(eventId)
  const units = useLegendaryEventUnits()
  const roster = useLegendaryEventRoster()
  const battles = useLegendaryEventBattles(eventId)
  const syncTimes = useLegendaryEventSyncTimes()
  const config = useClearEstimateConfig(useUnitPowerContext())
  const { query: plan } = usePlanWriteQueue(eventId)
  // Show paid options is an account setting; the wizard plans with it as the stored plan's own.
  const paid = useShowPaidOptions()
  const unitName = useUnitName()
  const eventData = event.status === "ready" ? event.data : undefined
  const goalTargets = useLegendaryEventGoalTargets(useAllowedUnitIds(eventData))
  const [nowMs, setNowMs] = useState(() => Date.now())
  const sync = usePlayerDataStatus()
  // A finished sync refreshes the reads one by one: its time can arrive before its event progress.
  const refreshing = useLocalDataRefreshing()

  const reads = [event, events, progress, units, roster, battles] as const
  const failed = reads.find((read) => read.status === "error")
  const settled =
    reads.every((read) => read.status === "ready") &&
    config.status !== "loading" &&
    syncTimes.status !== "loading" &&
    plan.status !== "pending" &&
    !paid.loading &&
    !paid.failed &&
    goalTargets.status !== "loading"

  // The reads hand out a new state object every render; the memo keys on their data, which only
  // changes when the underlying query does. `settled` says the reads are ready: progress and the
  // roster read as undefined until synced (an upcoming event has no progress yet).
  const eventsData = events.status === "ready" ? events.data : undefined
  const unitsData = units.status === "ready" ? units.data : undefined
  const rosterData = roster.status === "ready" ? roster.data : undefined
  const battlesData = battles.status === "ready" ? battles.data : undefined
  const missions = useTokenMissionsSource(eventData, unitsData, battlesData)
  const progressData = progress.status === "ready" ? progress.data : undefined
  const syncedAtMs =
    syncTimes.status === "ready" ? syncTimes.data.syncedAtMs : null
  // A sync stores the roster before the event progress: until one finished, a roster alone would plan
  // the event as if no point had been scored.
  const neverSynced = syncTimes.status === "ready" && syncedAtMs === null
  const progressObservedAtMs =
    syncTimes.status === "ready" ? syncTimes.data.progressObservedAtMs : null
  // Re-derived every minute; kept while its window is unchanged so the draft does not restart.
  const [lifecycle, setLifecycle] = useState(event.lifecycle)
  if (!sameLifecycle(lifecycle, event.lifecycle)) setLifecycle(event.lifecycle)
  const ready = useMemo(() => {
    if (
      !settled ||
      !eventData ||
      !lifecycle ||
      !eventsData ||
      !unitsData ||
      !battlesData ||
      !rosterData ||
      config.status !== "ready" ||
      !plan.data
    ) {
      return null
    }
    const synced = typeof progressData === "object" ? progressData : undefined
    const resolution = resolveLegendaryEventRunsAt(eventData, synced, nowMs)
    const runDates = legendaryEventRunDates(eventData, eventsData)
    const unitsById = new Map(unitsData.map((unit) => [unit.id, unit]))
    // Translated once per unit: the upgrade search names every lane's units for each of its
    // thousands of team suggestions, and the translation lookups were a large share of it.
    const names = new Map<string, string>()
    const inputs: PlanInputs = {
      event: eventData,
      lanes: LEGENDARY_EVENT_LANE_IDS.map((laneId) => {
        const model = buildLanePointsModel(eventData[laneId])
        return {
          laneId,
          lane: eventData[laneId],
          model,
          progress: buildSyncedLaneProgress(model, synced?.[laneId]),
          battlePowers:
            laneThresholdPowers(
              eventData[laneId].battleIds,
              battlesData,
              config.config
            ) ?? [],
          config: laneEstimateConfig(
            config.config,
            eventData.id,
            laneId,
            eventData[laneId],
            unitsData
          ),
        }
      }),
      units: unitsData,
      roster: rosterData,
      config: config.config,
      lifecycle,
      resolution,
      nowMs,
      progress: synced,
      progressObservedAtMs,
      eventUnit: rosterData.find((unit) => unit.unitId === eventData.id),
      plan: { ...plan.data, showPaidOptions: paid.showPaidOptions },
      runStarts: runDates.starts,
      initialRarityOf: (unitId) =>
        unitsById.get(unitId as never)?.initialRarity,
      nameOf: (unitId) => {
        let name = names.get(unitId)
        if (name === undefined) {
          name = unitName("Character", unitId)
          names.set(unitId, name)
        }
        return name
      },
    }
    const masterTable = buildMasterTable({
      events: eventsData.map((entry) => ({ event: entry })),
      units: unitsData,
      roster: rosterData,
      unitSet: "all",
      pointsMode: "all",
    })
    const totals = new Map(
      masterTable.rows.map((row) => [row.unitId, row.total])
    )
    return {
      inputs,
      runDates,
      masterTotal: (unitId: string) => totals.get(unitId) ?? 0,
      hordeMultiplier: (unitId: string) =>
        unitHordeMultiplier(config.config, unitId),
    }
  }, [
    settled,
    eventData,
    lifecycle,
    eventsData,
    unitsData,
    rosterData,
    battlesData,
    progressData,
    config,
    plan.data,
    paid.showPaidOptions,
    progressObservedAtMs,
    nowMs,
    unitName,
  ])

  // The first complete inputs are kept for the life of the page, like the clock: a refetch or a
  // late translation load would otherwise restart the upgrade search (spec: the search restarts
  // only when its inputs change). Create still writes on the latest stored revision.
  const [frozen, setFrozen] = useState<Extract<
    PlanSource,
    { status: "ready" }
  > | null>(null)
  const [frozenSyncMs, setFrozenSyncMs] = useState<number | null>(null)
  const plannable =
    event.lifecycle?.state !== undefined &&
    event.lifecycle.state !== "archived" &&
    config.status === "ready" &&
    Boolean(config.config.unitPower)
  if (
    !frozen &&
    plannable &&
    ready &&
    !neverSynced &&
    !refreshing &&
    eventData &&
    goalTargets.status !== "loading"
  ) {
    setFrozen({
      status: "ready",
      event: eventData,
      ...ready,
      goalTargets:
        goalTargets.status === "ready" ? goalTargets.byUnit : NO_GOAL_TARGETS,
    })
    setFrozenSyncMs(syncedAtMs)
  }
  // A sync that ended after the freeze and changed what the plan reads. Data that only refetched is
  // not newer: the sync time tells the two apart.
  const outdated =
    frozen !== null &&
    ready !== null &&
    syncedAtMs !== null &&
    syncedAtMs !== frozenSyncMs &&
    (ready.inputs.roster !== frozen.inputs.roster ||
      ready.inputs.progress !== frozen.inputs.progress)

  // The missions source lands after the freeze when the NPC dataset is slower; it only feeds the
  // Missions order, so it joins the frozen inputs without restarting anything.
  const frozenSource = useMemo(() => {
    if (!frozen || (!missions && !outdated)) return frozen
    return {
      ...frozen,
      ...(missions ? { missions } : {}),
      ...(outdated
        ? {
            update: () => {
              setNowMs(Date.now())
              setFrozen(null)
            },
          }
        : {}),
    }
  }, [frozen, missions, outdated])

  if (!isAuthenticated) return { status: "signedOut" }
  if (frozen && frozenSource) {
    const { inputs } = frozen
    const economy = {
      runs: inputs.plan.runs,
      showPaidOptions: inputs.plan.showPaidOptions,
    }
    if (stepTargets(inputs, economy).length === 0) {
      // A catalog record cached before rewards were served has no ladder.
      const rewards = inputs.event.rewards as
        LegendaryEvent["rewards"] | undefined
      return {
        status: "nothingToReach",
        event: frozen.event,
        reason: rewards ? "fullyAscended" : "noLadder",
      }
    }
    return frozenSource
  }
  // A failed settings read would plan with the default Show paid options, not the account's.
  if (failed || plan.status === "error" || paid.failed) {
    return {
      status: "error",
      retry: () => {
        event.retry()
        void plan.refetch()
        paid.retry()
      },
    }
  }
  if (event.status === "ready" && event.missing) {
    return { status: "missing" }
  }
  if (!eventData || !event.lifecycle) return { status: "loading" }
  if (event.lifecycle.state === "archived") {
    return { status: "finished", event: eventData }
  }
  if (config.status === "failed") {
    return { status: "noEstimates", event: eventData, missing: config.missing }
  }
  if (config.status === "ready" && !config.config.unitPower) {
    return { status: "noEstimates", event: eventData, missing: ["unitPower"] }
  }
  if (neverSynced || (roster.status === "ready" && rosterData === undefined)) {
    // A finished sync's roster is read a moment after its status.
    return sync.status === "syncing" || sync.status === "ready"
      ? { status: "syncing" }
      : { status: "notSynced", event: eventData }
  }
  if (!ready || refreshing || goalTargets.status !== "ready") {
    // A failed goal read plans without reusing goals rather than blocking the wizard.
    if (ready && !refreshing && goalTargets.status === "failed") {
      return {
        status: "ready",
        event: eventData,
        ...ready,
        goalTargets: NO_GOAL_TARGETS,
        missions,
      }
    }
    return { status: "loading" }
  }
  return {
    status: "ready",
    event: eventData,
    ...ready,
    goalTargets: goalTargets.byUnit,
    missions,
  }
}
