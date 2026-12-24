import { useCallback, useEffect, useRef, useState } from "react"

import {
  HRE_PRESETS,
  HRE_RANK_PICKS,
  hreStepProgression,
} from "@/entities/hre-mission"
import type {
  HrePreset,
  HreRankPick,
  HreRarityStepId,
} from "@/entities/hre-mission"
import { safeStorage, storageKeys } from "@/shared/lib"

/** What the player tracks for one 1.45 event: the points planned before it starts, the tier aimed
 *  for, the points earned so far, missions done per chain, crates opened and the currency held. */
export type HrePayoffEventProgress = {
  /** The end-of-event points planned before the event starts. */
  target: number | null
  /** The event points earned so far (entered while it runs). */
  points: number | null
  /** When `points` were entered (ms), which is what their pace is measured from. */
  pointsAt: number | null
  /** The tier the player aims for. */
  tier: HreRarityStepId | null
  /** The energy put aside before the start, inbox included. */
  energy: number | null
  /** When `energy` was entered (ms): the refills bought after that day come on top. */
  energyAt: number | null
  /** Missions done by chain id. */
  chains: Readonly<Record<string, number>>
  crates: number
  /** Saved below zero when Undo takes back currency that was spent since (shown as 0), so taking the
   *  spending back too restores the balance. */
  currency: number | null
}

/** The payoff inputs: the spend preset, rank pick and daily energy refills (per browser) and each
 *  event's progress. */
export type HrePayoffProgress = {
  preset: HrePreset
  rank: HreRankPick
  /** The dearest refill bought each day before an event, by its key (see `refillOptions`); null
   *  for the default. */
  refills: string | null
  events: Readonly<Record<string, HrePayoffEventProgress>>
}

const DEFAULT_HRE_PAYOFF_EVENT: HrePayoffEventProgress = {
  target: null,
  points: null,
  pointsAt: null,
  tier: null,
  energy: null,
  energyAt: null,
  chains: {},
  crates: 0,
  currency: null,
}

const DEFAULT_PROGRESS: HrePayoffProgress = {
  preset: "free",
  rank: null,
  refills: null,
  events: {},
}

const wholeOrNull = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : null

const integerOrNull = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) ? value : null

const tierOrNull = (value: unknown): HreRarityStepId | null =>
  typeof value === "string" &&
  hreStepProgression(value as HreRarityStepId) !== undefined
    ? (value as HreRarityStepId)
    : null

function parseEvent(value: unknown): HrePayoffEventProgress | null {
  if (typeof value !== "object" || value === null) return null
  const entry = value as Record<string, unknown>
  const chains: Record<string, number> = {}
  if (typeof entry.chains === "object" && entry.chains !== null) {
    for (const [id, done] of Object.entries(entry.chains)) {
      const parsed = wholeOrNull(done)
      if (parsed !== null) chains[id] = parsed
    }
  }
  return {
    target: wholeOrNull(entry.target),
    points: wholeOrNull(entry.points),
    pointsAt: wholeOrNull(entry.pointsAt),
    tier: tierOrNull(entry.tier),
    energy: wholeOrNull(entry.energy),
    energyAt: wholeOrNull(entry.energyAt),
    chains,
    crates: wholeOrNull(entry.crates) ?? 0,
    currency: integerOrNull(entry.currency),
  }
}

/** The stored payoff inputs; anything unreadable falls back to the defaults. */
export function parseHrePayoffProgress(value: unknown): HrePayoffProgress {
  if (typeof value !== "object" || value === null) return DEFAULT_PROGRESS
  const stored = value as Record<string, unknown>
  const preset = HRE_PRESETS.find((item) => item === stored.preset) ?? "free"
  const rank =
    HRE_RANK_PICKS.find((item) => item === stored.rank) ?? DEFAULT_PROGRESS.rank
  const events: Record<string, HrePayoffEventProgress> = {}
  if (typeof stored.events === "object" && stored.events !== null) {
    for (const [key, entry] of Object.entries(stored.events)) {
      const parsed = parseEvent(entry)
      if (parsed) events[key] = parsed
    }
  }
  const refills = typeof stored.refills === "string" ? stored.refills : null
  return { preset, rank, refills, events }
}

/** The saved payoff inputs, or null when nothing readable is saved (or storage is blocked). */
function readStored(): HrePayoffProgress | null {
  try {
    const raw = safeStorage.get(storageKeys.userHrePayoff)
    return raw ? parseHrePayoffProgress(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

const read = (): HrePayoffProgress => readStored() ?? DEFAULT_PROGRESS

/** Every mounted reader of the payoff inputs. An Undo can come from a toast that outlived the page it
 *  was pressed for, so the page mounted since has to hear of the edit. */
const listeners = new Set<(progress: HrePayoffProgress) => void>()

export type HrePayoffActions = {
  setPreset: (preset: HrePreset) => void
  setRank: (rank: HreRankPick) => void
  setRefills: (refills: string) => void
  setTarget: (target: number | null) => void
  setPoints: (points: number | null) => void
  /** Aims for a tier, or for none. */
  setTier: (tier: HreRarityStepId | null) => void
  setEnergy: (energy: number | null) => void
  setChainDone: (chainId: string, done: number) => void
  setCrates: (crates: number) => void
  setCurrency: (currency: number | null) => void
  /** Applies one finished step (a mission done, a crate opened) or, negated, takes it back. */
  applyStep: (step: HrePayoffStep) => void
}

/** A finished step: one mission of a chain or one crate, and what it does to the currency held. */
export type HrePayoffStep = {
  chainId?: string
  missions?: number
  crates?: number
  currency: number
}

const atLeastZero = (value: number) => Math.max(0, value)

/** The event's progress after a step; the currency held stays unknown when it isn't tracked. */
function afterStep(
  event: HrePayoffEventProgress,
  step: HrePayoffStep
): HrePayoffEventProgress {
  const { chainId, missions = 0, crates = 0 } = step
  return {
    ...event,
    chains: chainId
      ? {
          ...event.chains,
          [chainId]: atLeastZero((event.chains[chainId] ?? 0) + missions),
        }
      : event.chains,
    crates: atLeastZero(event.crates + crates),
    currency: event.currency === null ? null : event.currency + step.currency,
  }
}

/**
 * The payoff inputs of the event `key` (null keeps edits in memory only for the preset and rank),
 * saved in this browser under the account prefix, so sign-out removes them.
 */
export function useHrePayoffProgress(key: string | null): [
  {
    preset: HrePreset
    rank: HreRankPick
    refills: string | null
    event: HrePayoffEventProgress
  },
  HrePayoffActions,
] {
  const [all, setAll] = useState(read)
  // The latest inputs for edits when nothing is saved (storage is blocked).
  const latest = useRef(all)
  useEffect(() => {
    const listener = (next: HrePayoffProgress) => {
      latest.current = next
      setAll(next)
    }
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])
  const update = useCallback(
    (change: (current: HrePayoffProgress) => HrePayoffProgress) => {
      // Each edit applies to what is saved now, so an edit in another tab (another event, the rank)
      // isn't overwritten by this tab's older copy; in memory only when nothing is saved. It is saved
      // here, not in a state updater, which never runs once the page is gone.
      const next = change(readStored() ?? latest.current)
      latest.current = next
      // Best-effort: the in-memory value still updates.
      safeStorage.set(storageKeys.userHrePayoff, JSON.stringify(next))
      for (const listener of listeners) listener(next)
    },
    []
  )
  const updateEvent = useCallback(
    (change: (current: HrePayoffEventProgress) => HrePayoffEventProgress) => {
      if (!key) return
      update((current) => ({
        ...current,
        events: {
          ...current.events,
          [key]: change(current.events[key] ?? DEFAULT_HRE_PAYOFF_EVENT),
        },
      }))
    },
    [key, update]
  )
  const saved = (key && all.events[key]) || DEFAULT_HRE_PAYOFF_EVENT
  const event =
    saved.currency !== null && saved.currency < 0
      ? { ...saved, currency: 0 }
      : saved
  const actions: HrePayoffActions = {
    setPreset: (preset) => update((current) => ({ ...current, preset })),
    setRank: (rank) => update((current) => ({ ...current, rank })),
    setRefills: (refills) => update((current) => ({ ...current, refills })),
    setTarget: (target) => updateEvent((current) => ({ ...current, target })),
    setPoints: (points) => {
      const pointsAt = points === null ? null : Date.now()
      updateEvent((current) => ({ ...current, points, pointsAt }))
    },
    setTier: (tier) => updateEvent((current) => ({ ...current, tier })),
    setEnergy: (energy) => {
      const energyAt = energy === null ? null : Date.now()
      updateEvent((current) => ({ ...current, energy, energyAt }))
    },
    setChainDone: (chainId, done) =>
      updateEvent((current) => ({
        ...current,
        chains: { ...current.chains, [chainId]: done },
      })),
    setCrates: (crates) => updateEvent((current) => ({ ...current, crates })),
    setCurrency: (currency) =>
      updateEvent((current) => ({ ...current, currency })),
    applyStep: (step) => updateEvent((current) => afterStep(current, step)),
  }
  return [
    { preset: all.preset, rank: all.rank, refills: all.refills, event },
    actions,
  ]
}
