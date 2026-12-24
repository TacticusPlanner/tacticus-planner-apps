import type { TFunction } from "i18next"

import {
  hreDailyPoints,
  pointsForEnergy,
  projectedPoints,
  weeksBought,
} from "@/entities/hre-mission"
import type {
  HreChain,
  HreDailyPoints,
  HrePayoffRules,
  HrePreset,
} from "@/entities/hre-mission"
import { DAY_MS } from "@/shared/lib"

type EventStatus = "running" | "upcoming" | "past"

type EventWindow = { startUtc: string; endUtc: string; nowMs: number }

const WEEK_MS = 7 * DAY_MS
/** The first days of an event say little about its pace: players start with banked energy. */
const EARLY_DAYS = 2
/** From this many days before the end on, only finished missions count. */
const LAST_DAYS = 2

const wholeDays = (event: Pick<EventWindow, "startUtc" | "endUtc">) =>
  Math.max(
    1,
    Math.round((Date.parse(event.endUtc) - Date.parse(event.startUtc)) / DAY_MS)
  )

/** Where the end-of-event points come from: nothing entered yet, the points planned, the target
 *  tier's need, the pace of the points entered, points entered too early for a pace (`early`), or
 *  a past event's final points. */
type PayoffBasis = "none" | "plan" | "target" | "pace" | "early" | "final"

/**
 * The end-of-event points the payoff uses. A running event stretches the points earned to the whole
 * event at the pace they had when they were entered, so an old entry doesn't fade as days pass.
 * Points entered on the first two days don't set a pace (banked energy makes it run high): the plan
 * counts instead, or the points themselves when they are more. Before any points are entered, and
 * before the event starts, the plan counts: the points planned, else what the target tier needs. A
 * past event ends at the last points entered, else the plan. The plan is kept apart so it never
 * reads as points already earned.
 */
export function payoffEndPoints(
  input: EventWindow & {
    points: number | null
    /** When the points were entered; null (an older save) counts as now. */
    pointsAt: number | null
    /** The points planned. */
    target: number | null
    /** The points the target tier needs at the picked rank and spend; null without one. */
    tierPoints: number | null
    status: EventStatus
  }
): { points: number; basis: PayoffBasis } {
  const { points, target, tierPoints, status } = input
  const plan =
    target !== null
      ? ({ points: target, basis: "plan" } as const)
      : tierPoints !== null && tierPoints > 0
        ? ({ points: tierPoints, basis: "target" } as const)
        : ({ points: 0, basis: "none" } as const)
  if (status === "upcoming" || points === null) return plan
  if (status === "past") return { points, basis: "final" }
  const startMs = Date.parse(input.startUtc)
  const enteredMs = Math.min(input.pointsAt ?? input.nowMs, input.nowMs)
  const day = Math.max(1, Math.ceil((enteredMs - startMs) / DAY_MS))
  if (day <= EARLY_DAYS)
    return { points: Math.max(plan.points, points), basis: "early" }
  return {
    points: projectedPoints(points, day, wholeDays(input)),
    basis: "pace",
  }
}

/** What reaching the target tier takes from now on. */
export type TargetPlan =
  /** Not even the last milestone gets there at this rank and spend. */
  | { kind: "unreachable" }
  /** The rank and spend get there without points. */
  | { kind: "free" }
  /** The points earned already cover it. */
  | { kind: "reached" }
  | {
      kind: "perDay"
      /** Points still to earn, and the days left for them. */
      left: number
      days: number
      perDay: number
    }

/** The days that still score: all of them before the start, the days left while the event runs. */
const scoringDays = (
  event: EventWindow & { status: "running" | "upcoming" }
) =>
  event.status === "running"
    ? Math.max(1, Math.ceil((Date.parse(event.endUtc) - event.nowMs) / DAY_MS))
    : wholeDays(event)

/** What the target tier still takes: spread over the whole event before it starts, over the days
 *  left while it runs. `needed` is the tier's end-of-event points, null when out of reach. */
export function targetPlan(
  input: EventWindow & {
    needed: number | null
    points: number | null
    status: "running" | "upcoming"
  }
): TargetPlan {
  const { needed } = input
  if (needed === null) return { kind: "unreachable" }
  if (needed === 0) return { kind: "free" }
  const running = input.status === "running"
  const left = needed - (running ? (input.points ?? 0) : 0)
  if (left <= 0) return { kind: "reached" }
  const days = scoringDays(input)
  return { kind: "perDay", left, days, perDay: Math.ceil(left / days) }
}

/** What the player can still earn, as an estimate. */
export type EarnablePoints = {
  daily: HreDailyPoints
  /** The days counted, rounded up: the whole event before it starts, else those since the points were
   *  entered. */
  days: number
  /** The points of the energy saved for day 1; 0 once it is spent. */
  saved: number
  /** The points to come over those days, to the hundred. */
  left: number
  /** The points at the end; null while a running event's points aren't entered. */
  end: number | null
  /** The points were entered over a day ago, so the days count from then. */
  sinceEntry: boolean
}

/**
 * About the points to come when all energy and tokens go into the event, with the energy saved before
 * the start. A running event counts from the moment its points were entered, so what was scored since
 * isn't lost, and only the part of a day that is left. The saved energy stays in until points are
 * entered or day 1 is over.
 */
export function earnablePoints(
  input: EventWindow & {
    status: "running" | "upcoming"
    points: number | null
    /** When the points were entered; null (an older save) counts as now. */
    pointsAt: number | null
    energyPerDay: number
    /** The energy ready for day 1. */
    savedEnergy: number
  }
): EarnablePoints {
  const { nowMs } = input
  const daily = hreDailyPoints(input.energyPerDay)
  const points = input.status === "running" ? input.points : 0
  const startMs = Date.parse(input.startUtc)
  const fromMs =
    input.status === "running" && points !== null
      ? Math.max(startMs, Math.min(input.pointsAt ?? nowMs, nowMs))
      : Math.max(startMs, nowMs)
  const days = Math.max(0, (Date.parse(input.endUtc) - fromMs) / DAY_MS)
  const unspent =
    input.status === "upcoming" || (points === null && nowMs < startMs + DAY_MS)
  const saved = unspent ? pointsForEnergy(input.savedEnergy) : 0
  const left = Math.round((saved + days * daily.total) / 100) * 100
  return {
    daily,
    days: Math.ceil(days),
    saved,
    left,
    end: points === null ? null : left + points,
    sinceEntry: nowMs - fromMs >= DAY_MS,
  }
}

/** The missions done by chain when only those count: in the last two days of an event and after it,
 *  once the player tracks any. Null while every mission can still be finished, or when nothing is
 *  tracked (an empty tracker, or one stepped back to zero, says nothing about the missions done). */
export function finishedMissionsOnly(
  input: EventWindow & {
    chains: Readonly<Record<string, number>>
    status: EventStatus
  }
): Readonly<Record<string, number>> | null {
  const ending =
    input.status === "past" ||
    (input.status === "running" &&
      Date.parse(input.endUtc) - input.nowMs <= LAST_DAYS * DAY_MS)
  const tracked = Object.values(input.chains).some((done) => done > 0)
  return ending && tracked ? input.chains : null
}

/** The chains the player can play now: the free ones, and each premium one the preset buys once its
 *  week has started. */
export function playableChains(
  chains: readonly HreChain[],
  preset: HrePreset,
  event: Pick<EventWindow, "startUtc" | "nowMs">
): HreChain[] {
  const startMs = Date.parse(event.startUtc)
  return chains.filter((chain) => {
    if (!chain.premium) return true
    const week = chain.week ?? 1
    return (
      week <= weeksBought(preset) &&
      event.nowMs >= startMs + (week - 1) * WEEK_MS
    )
  })
}

/** The whole typed value as a whole number from 0 ("1e4" is 10,000), or null when the field is
 *  empty or holds anything else ("10.5", "-3"). */
export function parseWhole(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === "") return null
  const parsed = Number(trimmed)
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null
}

/** A chain's name; an id the locale doesn't know shows as is. */
export function chainName(t: TFunction<"hre">, id: string): string {
  return t(`payoff.chains.${id}` as never, { defaultValue: id })
}

/** A chain's next mission after `done` missions (its 1-based number), or null once every mission
 *  is done. */
export function chainNextMission(chain: HreChain, done: number) {
  const index = Math.max(0, Math.min(done, chain.missions.length))
  const mission = chain.missions[index]
  return mission ? { number: index + 1, mission } : null
}

/** The next crate after `opened` crates: its 1-based number, cost and shards, and the currency still
 *  missing for it when the held currency is known; null once every crate is open. */
export function nextCrate(
  chests: HrePayoffRules["chests"],
  opened: number,
  held: number | null
) {
  const chest = chests[opened]
  if (!chest) return null
  return {
    number: opened + 1,
    cost: chest.cost,
    shards: chest.shards,
    missing: held === null ? null : Math.max(0, chest.cost - held),
  }
}
