import { rankOrder } from "@workspace/game-domain"

import type {
  AscensionStep,
  LegendaryEventRosterUnit,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import { compareCodeUnits, safeStorage, storageKeys } from "@/shared/lib"

import type { CreatedUpgrade } from "./plan-seeds"

const KEY = storageKeys.userLegendaryEventCreatedPlans

/** The plan Create wrote last for an event: the wizard starts from it until the roster changes. */
export interface CreatedPlanRecord {
  target: AscensionStep
  horizon: LegendaryEventRun
  /** Its upgrades in farming order, and those of them the player added. */
  upgrades: readonly CreatedUpgrade[]
  /** The draft keys of the suggested teams the player removed, so they are not suggested again. */
  removedTeams: readonly string[]
}

type StoredRecord = CreatedPlanRecord & { roster: string }

/** The roster's units and how far each is, so a record made on another roster is not used. */
function rosterSignature(roster: readonly LegendaryEventRosterUnit[]): string {
  return roster
    .map((unit) =>
      [
        unit.unitId,
        unit.progressionIndex,
        unit.rank,
        unit.appliedUpgradeSlots?.length ?? 0,
        ...(unit.abilities ?? []).map((ability) => ability.level),
      ].join(":")
    )
    .toSorted(compareCodeUnits)
    .join("|")
}

function readAll(): Record<string, StoredRecord> {
  const raw = safeStorage.get(KEY)
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed)
      ? (parsed as Record<string, StoredRecord>)
      : {}
  } catch {
    return {}
  }
}

const isUpgrade = (value: Partial<CreatedUpgrade> | null) =>
  typeof value?.unitId === "string" &&
  (value.rank === null || rankOrder.some((rank) => rank === value.rank))

/** The event's last created plan, when the roster is still the one it was made on. */
export function readCreatedPlan(
  eventId: string,
  roster: readonly LegendaryEventRosterUnit[]
): CreatedPlanRecord | null {
  const record = readAll()[eventId]
  if (
    !record ||
    record.roster !== rosterSignature(roster) ||
    !Array.isArray(record.upgrades) ||
    !record.upgrades.every(isUpgrade)
  ) {
    return null
  }
  const { target, horizon, upgrades, removedTeams } = record
  return {
    target,
    horizon,
    upgrades,
    removedTeams: Array.isArray(removedTeams) ? removedTeams : [],
  }
}

export function saveCreatedPlan(
  eventId: string,
  roster: readonly LegendaryEventRosterUnit[],
  record: CreatedPlanRecord
): void {
  // Records of other rosters are never read again.
  const signature = rosterSignature(roster)
  const kept = Object.entries(readAll()).filter(
    ([id, entry]) => id !== eventId && entry.roster === signature
  )
  safeStorage.set(
    KEY,
    JSON.stringify(
      Object.fromEntries([
        ...kept,
        [eventId, { ...record, roster: signature }] as const,
      ])
    )
  )
}

/** Start over: the event's wizard opens on a fresh search again. */
export function clearCreatedPlan(eventId: string): void {
  safeStorage.set(
    KEY,
    JSON.stringify(
      Object.fromEntries(
        Object.entries(readAll()).filter(([id]) => id !== eventId)
      )
    )
  )
}
