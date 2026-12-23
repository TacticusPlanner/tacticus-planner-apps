import {
  LEGENDARY_EVENT_RUN_DURATION_MS,
  runInputValues,
} from "@/entities/legendary-event"
import type {
  LegendaryEvent,
  LegendaryEventLifecycle,
  LegendaryEventProgress,
  LegendaryEventRun,
  LegendaryEventRunInputs,
  LegendaryEventRunResolution,
} from "@/entities/legendary-event"
import { DAY_MS } from "@/shared/lib"

// Ported from V1 `LeTokenService` and `LeRoundOutcomeForecastService` token counts (design D6),
// with V2's lifecycle for the run window and the synced bucket's observation instant for timing.

/** One ad token a day. */
const FULL_RUN_AD_TOKENS = 7
/** Buying the premium track (bonus delivery) for a run grants 6 tokens in that run. */
const BONUS_DELIVERY_TOKENS = 6

/** The event's served token bank, as the supply reads it. */
type LegendaryEventTokenBank = Pick<
  LegendaryEvent["tokens"],
  "start" | "regenSeconds" | "regenAmount"
>

/** A full run starts with the bank's opening tokens and regenerates every tick of the run but the
 *  last (V1: 7 × 8 − 1 ticks of 3 hours plus 6). */
const fullRunFreeTokens = (bank: LegendaryEventTokenBank) =>
  bank.start +
  (Math.floor(LEGENDARY_EVENT_RUN_DURATION_MS / (bank.regenSeconds * 1000)) -
    1) *
    bank.regenAmount

const RUNS: readonly LegendaryEventRun[] = [1, 2, 3]

export type RunSupplyState = "done" | "now" | "next" | "planned"

export interface RunSupply {
  run: LegendaryEventRun
  state: RunSupplyState
  /** True for the one conservative Next run of an unknown run (spec: the unknown state plans one
   *  conservative run): `run` is then only the depth key and is never shown, and no stored run
   *  inputs apply to it. */
  unknownRun: boolean
  free: number
  ad: number
  /** True when `ad` counts today's ad token as not watched yet (the Now run only). */
  adTodayPending: boolean
  bonusDelivery: number
  total: number
  /** Tokens the run could still add that `total` leaves out: ad tokens while Watch daily ads is
   *  off, and bonus delivery while Show paid options is on but it is neither planned nor bought. */
  unplanned: { ad: number; bonusDelivery: number }
  /** What a what-if's ticks took beyond the run's free tokens, already off `ad` and `bonusDelivery`:
   *  the ad and bonus delivery tokens that pay for them, and the tokens nothing in the run pays
   *  for. Absent when the free tokens cover the ticks. */
  overspend?: { ad: number; bonusDelivery: number; unpaid: number }
}

export interface TokenSupplyInput {
  /** The event's served token bank. */
  bank: LegendaryEventTokenBank
  lifecycle: LegendaryEventLifecycle
  /** The event's resolved runs (`resolveLegendaryEventRuns`), not the synced run alone. */
  resolution: LegendaryEventRunResolution
  /** The account's synced entry for the event; `undefined` when it has none. */
  progress:
    | Pick<
        LegendaryEventProgress,
        | "currentEventTokens"
        | "hasUsedAdForExtraTokenToday"
        | "extraCurrencyPerPayout"
      >
    | undefined
  /** When the `lre-progress` chunk was observed; null when unknown (the next token is then now). */
  progressObservedAtMs: number | null
  nowMs: number
  runs: readonly LegendaryEventRunInputs[] | undefined
  showPaidOptions: boolean
  /** The account's Watch daily ads setting (default true): false counts no ad token in any run. */
  watchAds?: boolean
}

const premiumPlanned = (
  runs: TokenSupplyInput["runs"],
  run: LegendaryEventRun,
  showPaidOptions: boolean
) => showPaidOptions && runInputValues(runs, run).premiumMissions > 0

function supply(
  run: LegendaryEventRun,
  state: RunSupplyState,
  free: number,
  ad: number,
  bonusDelivery: number,
  {
    unknownRun = false,
    adTodayPending = false,
    unplanned = NO_UNPLANNED,
    overspend,
  }: {
    unknownRun?: boolean
    adTodayPending?: boolean
    unplanned?: RunSupply["unplanned"]
    overspend?: RunSupply["overspend"]
  } = {}
): RunSupply {
  return {
    run,
    state,
    unknownRun,
    free,
    ad,
    adTodayPending,
    bonusDelivery,
    total: free + ad + bonusDelivery,
    unplanned,
    ...(overspend && { overspend }),
  }
}

const NO_UNPLANNED: RunSupply["unplanned"] = { ad: 0, bonusDelivery: 0 }

/** Bonus delivery the run could still buy: offered only with Show paid options on, when the run's
 *  inputs don't plan it and (for the Now run) it isn't bought yet. */
const unplannedBonusDelivery = (
  runs: TokenSupplyInput["runs"],
  run: LegendaryEventRun,
  showPaidOptions: boolean,
  alreadyBought = false
) =>
  showPaidOptions && !alreadyBought && !premiumPlanned(runs, run, true)
    ? BONUS_DELIVERY_TOKENS
    : 0

/** A token that lands this close to the run's end arrives as the run ends, so it is not counted
 *  (also absorbs the whole-second rounding of the synced `nextTokenInSeconds`). */
const RUN_END_TOLERANCE_MS = 60 * 1000

/** Regeneration ticks at `firstTickMs`, then every `regenMs`, that land before the run ends: a tick
 *  at (or within `RUN_END_TOLERANCE_MS` of) the run's end is not counted, as in a full run. */
function ticksBeforeRunEnd(
  firstTickMs: number,
  runEndMs: number,
  regenMs: number
) {
  return Math.max(
    0,
    Math.ceil((runEndMs - RUN_END_TOLERANCE_MS - firstTickMs) / regenMs)
  )
}

/** The run that is Now: free tokens from the synced bucket and its regeneration until the run ends,
 *  ad tokens for the days left, and bonus delivery when planned but not yet bought. */
function currentRunSupply(
  run: LegendaryEventRun,
  runEndMs: number,
  input: TokenSupplyInput
): RunSupply {
  const { bank, progress, progressObservedAtMs, nowMs } = input
  const bucket = progress?.currentEventTokens ?? null
  const regenMs =
    (bucket && bucket.regenDelayInSeconds > 0
      ? bucket.regenDelayInSeconds
      : bank.regenSeconds) * 1000
  const nextTokenMs = bucket
    ? (progressObservedAtMs ?? nowMs) +
      Math.max(0, bucket.nextTokenInSeconds) * 1000
    : nowMs
  // With no bucket the timer is unknown: regenerate from now, the first token one tick away.
  const regenTicks = ticksBeforeRunEnd(
    bucket ? nextTokenMs : nowMs + regenMs,
    runEndMs,
    regenMs
  )
  // A what-if spends tokens the bucket doesn't hold yet (`current` is then negative): later tokens
  // pay for them, free ones first, and a run never supplies fewer than 0.
  const freeLeft = (bucket?.current ?? 0) + regenTicks * bank.regenAmount
  const free = Math.max(0, freeLeft)
  const overspent = free - freeLeft
  const remainingMs = runEndMs - nowMs - 1
  const countsAds = input.watchAds !== false && remainingMs > 0
  // The daily ad resets with the run's days (counted back from the run's end). A flag observed in
  // an earlier day than now is yesterday's, so today's ad is still to watch.
  const adDay = (atMs: number) => Math.floor((runEndMs - atMs - 1) / DAY_MS)
  const adUsedToday =
    progress?.hasUsedAdForExtraTokenToday === true &&
    (progressObservedAtMs === null ||
      adDay(progressObservedAtMs) === adDay(nowMs))
  // The ad tokens the rest of the run offers: one a day left, plus today's unless watched.
  const adsLeft =
    remainingMs > 0
      ? Math.floor(remainingMs / DAY_MS) + (adUsedToday ? 0 : 1)
      : 0
  const adTokens = countsAds ? adsLeft : 0
  const adSpent = Math.min(adTokens, overspent)
  const alreadyBought = (progress?.extraCurrencyPerPayout ?? 0) > 0
  const bonusTokens =
    premiumPlanned(input.runs, run, input.showPaidOptions) && !alreadyBought
      ? BONUS_DELIVERY_TOKENS
      : 0
  const bonusSpent = Math.min(bonusTokens, overspent - adSpent)
  const ad = adTokens - adSpent
  return supply(run, "now", free, ad, bonusTokens - bonusSpent, {
    adTodayPending: ad > 0 && !adUsedToday,
    overspend:
      overspent > 0
        ? {
            ad: adSpent,
            bonusDelivery: bonusSpent,
            unpaid: overspent - adSpent - bonusSpent,
          }
        : undefined,
    unplanned: {
      ad: countsAds ? 0 : adsLeft,
      bonusDelivery: unplannedBonusDelivery(
        input.runs,
        run,
        input.showPaidOptions,
        alreadyBought
      ),
    },
  })
}

/**
 * Tokens each run 1–3 still supplies (spec: token supply per run) from the resolved runs; null for
 * an archived event or once every run has ended. Active: runs before the run in progress are Done,
 * it is Now and later runs are Planned. Upcoming: the ended runs are Done and the rest Planned, the
 * first of them labelled Next. Unknown run: one Next run of the Planned count, without run inputs.
 */
export function runTokenSupply(input: TokenSupplyInput): RunSupply[] | null {
  const { bank, lifecycle, resolution, runs, showPaidOptions } = input
  if (lifecycle.state === "archived") return null
  const fullRunFree = fullRunFreeTokens(bank)
  const fullRunAd = input.watchAds === false ? 0 : FULL_RUN_AD_TOKENS

  const unplannedAd = input.watchAds === false ? FULL_RUN_AD_TOKENS : 0
  const planned = (run: LegendaryEventRun, state: RunSupplyState) =>
    supply(
      run,
      state,
      fullRunFree,
      fullRunAd,
      premiumPlanned(runs, run, showPaidOptions) ? BONUS_DELIVERY_TOKENS : 0,
      {
        unplanned: {
          ad: unplannedAd,
          bonusDelivery: unplannedBonusDelivery(runs, run, showPaidOptions),
        },
      }
    )

  if (resolution.kind === "unknown") {
    return [
      supply(1, "next", fullRunFree, fullRunAd, 0, {
        unknownRun: true,
        unplanned: {
          ad: unplannedAd,
          bonusDelivery: showPaidOptions ? BONUS_DELIVERY_TOKENS : 0,
        },
      }),
    ]
  }

  if (lifecycle.state === "active") {
    const current = resolution.currentRun ?? 1
    return RUNS.map((run) =>
      run < current
        ? supply(run, "done", 0, 0, 0)
        : run === current
          ? currentRunSupply(run, lifecycle.runEndMs, input)
          : planned(run, "planned")
    )
  }

  const { endedRuns, nextRun } = resolution
  if (nextRun === null) return null
  return RUNS.map((run) =>
    run <= endedRuns
      ? supply(run, "done", 0, 0, 0)
      : planned(run, run === nextRun ? "next" : "planned")
  )
}
