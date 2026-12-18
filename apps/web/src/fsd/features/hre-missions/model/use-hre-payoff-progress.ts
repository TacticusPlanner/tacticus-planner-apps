import { useCallback, useState } from "react"

import { HRE_PRESETS, HRE_RANK_PICKS } from "@/entities/hre-mission"
import type { HrePreset, HreRankPick } from "@/entities/hre-mission"
import { safeStorage, storageKeys } from "@/shared/lib"

/** What the player tracks for one 1.45 event: the points planned before it starts, the points
 *  earned so far, missions done per chain, crates opened and the currency held. */
export type HrePayoffEventProgress = {
  /** The end-of-event points planned before the event starts. */
  target: number | null
  /** The event points earned so far (entered while it runs). */
  points: number | null
  /** Missions done by chain id. */
  chains: Readonly<Record<string, number>>
  crates: number
  currency: number | null
}

/** The payoff inputs: the spend preset and rank pick (per browser) and each event's progress. */
export type HrePayoffProgress = {
  preset: HrePreset
  rank: HreRankPick
  events: Readonly<Record<string, HrePayoffEventProgress>>
}

const DEFAULT_HRE_PAYOFF_EVENT: HrePayoffEventProgress = {
  target: null,
  points: null,
  chains: {},
  crates: 0,
  currency: null,
}

const DEFAULT_PROGRESS: HrePayoffProgress = {
  preset: "free",
  rank: null,
  events: {},
}

const wholeOrNull = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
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
    chains,
    crates: wholeOrNull(entry.crates) ?? 0,
    currency: wholeOrNull(entry.currency),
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
  return { preset, rank, events }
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

export type HrePayoffActions = {
  setPreset: (preset: HrePreset) => void
  setRank: (rank: HreRankPick) => void
  setTarget: (target: number | null) => void
  setPoints: (points: number | null) => void
  setChainDone: (chainId: string, done: number) => void
  setCrates: (crates: number) => void
  setCurrency: (currency: number | null) => void
}

/**
 * The payoff inputs of the event `key` (null keeps edits in memory only for the preset and rank),
 * saved in this browser under the account prefix, so sign-out removes them.
 */
export function useHrePayoffProgress(
  key: string | null
): [
  { preset: HrePreset; rank: HreRankPick; event: HrePayoffEventProgress },
  HrePayoffActions,
] {
  const [all, setAll] = useState(read)
  const update = useCallback(
    (change: (current: HrePayoffProgress) => HrePayoffProgress) => {
      setAll((previous) => {
        // Each edit applies to what is saved now, so an edit in another tab (another event, the
        // rank) isn't overwritten by this tab's older copy; in memory only when nothing is saved.
        const next = change(readStored() ?? previous)
        // Best-effort: the in-memory value still updates.
        safeStorage.set(storageKeys.userHrePayoff, JSON.stringify(next))
        return next
      })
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
  const event = (key && all.events[key]) || DEFAULT_HRE_PAYOFF_EVENT
  const actions: HrePayoffActions = {
    setPreset: (preset) => update((current) => ({ ...current, preset })),
    setRank: (rank) => update((current) => ({ ...current, rank })),
    setTarget: (target) => updateEvent((current) => ({ ...current, target })),
    setPoints: (points) => updateEvent((current) => ({ ...current, points })),
    setChainDone: (chainId, done) =>
      updateEvent((current) => ({
        ...current,
        chains: { ...current.chains, [chainId]: done },
      })),
    setCrates: (crates) => updateEvent((current) => ({ ...current, crates })),
    setCurrency: (currency) =>
      updateEvent((current) => ({ ...current, currency })),
  }
  return [{ preset: all.preset, rank: all.rank, event }, actions]
}
