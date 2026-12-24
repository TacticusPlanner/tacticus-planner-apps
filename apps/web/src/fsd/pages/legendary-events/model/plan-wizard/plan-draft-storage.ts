import type {
  AscensionStep,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import {
  safeSessionStorage,
  safeStorage,
  sessionStorageKeys,
  storageKeys,
} from "@/shared/lib"

import { PLAN_WIZARD_STEPS } from "./plan-draft"
import type { PlanWizardStep } from "./plan-draft"
import { NO_TEAM_ADJUSTMENTS } from "./plan-evaluator"
import type { TeamAdjustments } from "./plan-evaluator"
import type { PlanEconomy } from "./plan-inputs"
import type { SeedUpgrade } from "./plan-seeds"
import type { DraftTeam } from "./plan-teams"

/** A team the user removed, with the name it had, so it can be undone. */
export interface RemovedTeam {
  team: DraftTeam
  name: string
}

/**
 * The wizard's draft kept in the tab's session storage (spec: the draft survives a reload): a
 * reload, a phone's app switch or leaving the wizard drops nothing. Team edits hold the draft keys
 * of the teams they are about; a generated team a new search no longer proposes simply has nothing
 * to apply to. Each event keeps its own; Create and Start over clear it.
 */
export interface StoredPlanDraft {
  eventId: string
  /** The user changed something, so reopening the wizard continues this draft. */
  dirty: boolean
  target: AscensionStep | null
  horizon: LegendaryEventRun | null
  ticks: string[] | null
  /** The recommendations seen at the last manual tick: later finds are new. */
  seen: ReadonlySet<string>
  economy: PlanEconomy | null
  planAnyway: boolean
  adjustments: TeamAdjustments
  removedTeams: ReadonlyMap<string, RemovedTeam>
  skippedSwaps: ReadonlySet<string>
  /** The upgrades the player added; null until the draft holds any choice of them. */
  ownUpgrades: readonly SeedUpgrade[] | null
  /** The units the player asked to leave out of the suggestions, in that order. */
  skippedUnits: readonly string[]
  /** The player asked for the search's ticks (Just enough, Plan anyway) instead of the upgrades of the
   *  plan created last. */
  leftCreated: boolean
  /** The step shown last, and the furthest one visited. */
  step: PlanWizardStep
  visited: number
}

const KEY = sessionStorageKeys.userPlanWizardDrafts

/** What is on disk: the draft with its sets and maps as arrays. */
type StoredJson = Partial<
  Omit<
    StoredPlanDraft,
    "adjustments" | "removedTeams" | "skippedSwaps" | "seen" | "step"
  >
> & {
  adjustments?: {
    replace?: boolean
    removed?: string[]
    edited?: [string, DraftTeam][]
    added?: DraftTeam[]
  }
  removedTeams?: [string, RemovedTeam][]
  skippedSwaps?: string[]
  seen?: string[]
  step?: string
}

const list = <T>(value: readonly T[] | undefined): readonly T[] =>
  Array.isArray(value) ? (value as readonly T[]) : []

const count = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0

/** The tab's drafts by event id, and the account they were made with: sign-out in another tab can't
 *  clear this one's storage, so a draft of another account is ignored. */
interface StoredDrafts {
  owner: string | null
  events: Record<string, StoredJson>
}

const currentOwner = () => safeStorage.get(storageKeys.userOwner)

function readDrafts(): StoredDrafts["events"] {
  const raw = safeSessionStorage.get(KEY)
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as Partial<StoredDrafts> | null
    return parsed?.owner === currentOwner() ? (parsed.events ?? {}) : {}
  } catch {
    return {}
  }
}

function writeDrafts(events: StoredDrafts["events"]) {
  safeSessionStorage.set(
    KEY,
    JSON.stringify({ owner: currentOwner(), events } satisfies StoredDrafts)
  )
}

/** The team changes; the shared default when there are none, so an untouched draft keeps using the
 *  search's own evaluator. */
function readAdjustments(stored: StoredJson["adjustments"]): TeamAdjustments {
  const adjustments = {
    replace: stored?.replace === true,
    removed: new Set(list(stored?.removed)),
    edited: new Map(list(stored?.edited)),
    added: list(stored?.added),
  }
  return adjustments.replace ||
    adjustments.removed.size > 0 ||
    adjustments.edited.size > 0 ||
    adjustments.added.length > 0
    ? adjustments
    : NO_TEAM_ADJUSTMENTS
}

export function readPlanDraft(eventId: string): StoredPlanDraft | null {
  const stored = readDrafts()[eventId]
  if (!stored) return null
  try {
    // The token plan had a step of its own; it is part of Review now.
    const saved = stored.step === "runs" ? "review" : stored.step
    const step = PLAN_WIZARD_STEPS.find((entry) => entry === saved)
    const at = step ? PLAN_WIZARD_STEPS.indexOf(step) : 0
    return {
      eventId,
      dirty: stored.dirty === true,
      target: stored.target ?? null,
      horizon: stored.horizon ?? null,
      ticks: Array.isArray(stored.ticks) ? stored.ticks : null,
      seen: new Set(list(stored.seen)),
      economy:
        stored.economy && Array.isArray(stored.economy.runs)
          ? stored.economy
          : null,
      planAnyway: stored.planAnyway === true,
      adjustments: readAdjustments(stored.adjustments),
      removedTeams: new Map(list(stored.removedTeams)),
      skippedSwaps: new Set(list(stored.skippedSwaps)),
      ownUpgrades: Array.isArray(stored.ownUpgrades)
        ? stored.ownUpgrades
        : null,
      skippedUnits: list(stored.skippedUnits),
      leftCreated: stored.leftCreated === true,
      step: step ?? PLAN_WIZARD_STEPS[0],
      visited: Math.min(
        Math.max(count(stored.visited), at),
        PLAN_WIZARD_STEPS.length - 1
      ),
    }
  } catch {
    // Entries that are not key and value pairs: start over rather than fail the page.
    return null
  }
}

/** Saves a part of the event's draft, keeping the rest (the draft and the step save on their own). */
export function savePlanDraft(
  eventId: string,
  patch: Partial<Omit<StoredPlanDraft, "eventId">>
): void {
  const { adjustments, removedTeams, skippedSwaps, seen, ...plain } = patch
  const drafts = readDrafts()
  const next: StoredJson = {
    ...drafts[eventId],
    ...plain,
    ...(adjustments
      ? {
          adjustments: {
            replace: adjustments.replace,
            removed: [...adjustments.removed],
            edited: [...adjustments.edited],
            added: [...adjustments.added],
          },
        }
      : {}),
    ...(removedTeams ? { removedTeams: [...removedTeams] } : {}),
    ...(skippedSwaps ? { skippedSwaps: [...skippedSwaps] } : {}),
    ...(seen ? { seen: [...seen] } : {}),
    eventId,
  }
  writeDrafts({ ...drafts, [eventId]: next })
}

export function clearPlanDraft(eventId: string): void {
  writeDrafts(
    Object.fromEntries(
      Object.entries(readDrafts()).filter(([id]) => id !== eventId)
    )
  )
}

/**
 * Drops the team changes from the event's draft once Create has saved them while another part
 * failed: they are the stored plan's teams now, so the draft must not add, edit or replace them
 * again. Generated teams the user removed stay removed.
 */
export function dropWrittenTeams(eventId: string): void {
  const draft = readPlanDraft(eventId)
  if (!draft) return
  savePlanDraft(eventId, {
    adjustments: { ...NO_TEAM_ADJUSTMENTS, removed: draft.adjustments.removed },
    removedTeams: new Map(
      [...draft.removedTeams].filter(([, { team }]) => team.storedId === null)
    ),
  })
}
