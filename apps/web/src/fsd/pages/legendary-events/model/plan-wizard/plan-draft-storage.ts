import type {
  AscensionStep,
  LegendaryEventRun,
} from "@/entities/legendary-event"
import { safeSessionStorage, sessionStorageKeys } from "@/shared/lib"

import type { PlanEconomy } from "./plan-inputs"

/**
 * The wizard's choices kept in the tab's session storage (LE audit 4, W1): a reload or a phone's
 * app switch no longer drops the target, the run it is planned for, the ticked upgrades and the
 * edited run inputs. Team edits are not kept (they hold draft keys of the generated teams, which a
 * new search may not reproduce). One event at a time; Create or leaving for another event clears it.
 */
export interface StoredPlanDraft {
  eventId: string
  target: AscensionStep | null
  horizon: LegendaryEventRun | null
  ticks: string[] | null
  economy: PlanEconomy | null
}

const KEY = sessionStorageKeys.planWizardDraft

export function readPlanDraft(eventId: string): StoredPlanDraft | null {
  const raw = safeSessionStorage.get(KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<StoredPlanDraft> | null
    if (!parsed || parsed.eventId !== eventId) return null
    return {
      eventId,
      target: parsed.target ?? null,
      horizon: parsed.horizon ?? null,
      ticks: Array.isArray(parsed.ticks) ? parsed.ticks : null,
      economy:
        parsed.economy && Array.isArray(parsed.economy.runs)
          ? parsed.economy
          : null,
    }
  } catch {
    return null
  }
}

export function writePlanDraft(draft: StoredPlanDraft): void {
  safeSessionStorage.set(KEY, JSON.stringify(draft))
}

export function clearPlanDraft(): void {
  safeSessionStorage.remove(KEY)
}
