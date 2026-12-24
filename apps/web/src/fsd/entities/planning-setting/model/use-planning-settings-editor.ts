import { useRef, useState } from "react"

import type { Rarity } from "@workspace/game-domain"

import { useAnalyticsActions } from "@/shared/analytics"
import type { AnalyticsEvent } from "@/shared/analytics"
import type { ReadState } from "@/shared/lib"

import { withLocationAllowed } from "./raid-location-rules"
import type { RaidLocation } from "./raid-location-rules"
import { excludedLocationsOf, normalizeXpBookRarity, xpIncomeOf } from "./types"
import type { PlanningSettings } from "./types"
import { usePlanPreference } from "./use-plan-preference"
import { usePlanningSettings } from "./use-planning-settings"
import { useSettingsWriter } from "./use-settings-writer"
import { xpIncomeMode } from "./xp-income"
import type { XpIncome } from "./xp-income"

type EditedValues = Partial<
  Pick<PlanningSettings, "dailyEnergy" | "xpBookRarity" | "xpIncome">
>

/** One change of the raid locations: a cell set, or every cell allowed. */
type LocationEdit = "allowAll" | { cell: RaidLocation; allowed: boolean }

/**
 * What the player changed since the dialog opened. The locations are kept as changes, not as a list:
 * a list copied before the account's settings loaded would replace the stored one.
 */
type Edits = { values: EditedValues; locations: readonly LocationEdit[] }

const noEdits: Edits = { values: {}, locations: [] }

const withLocationEdits = (
  settings: PlanningSettings,
  edits: readonly LocationEdit[]
): RaidLocation[] =>
  edits.reduce<RaidLocation[]>(
    (excluded, edit) =>
      edit === "allowAll"
        ? []
        : withLocationAllowed(excluded, edit.cell, edit.allowed),
    excludedLocationsOf(settings)
  )

type PlanningSettingChange = Extract<
  AnalyticsEvent,
  { type: "planning_setting_changed" }
>

/**
 * The Planning settings dialog's values, saved as they change (style guide rule 3: planner-only
 * settings have no Save button). Writes run one at a time, each starting from what the previous
 * one stored (`useSettingsWriter`), so two quick edits never conflict with each other. `onError`
 * gets the failure of a write. After one, energy, rarity, XP income and the locations stay as edited so the player can
 * try again; the raid order and the switches turn back to the stored value the plans follow.
 * Until a value is edited it is the stored one, so the dialog may open before the settings load.
 */
export function usePlanningSettingsEditor(onError: (error: unknown) => void) {
  const { captureEvent } = useAnalyticsActions()
  const { settings, loading, failed, retry } = usePlanningSettings()
  const write = useSettingsWriter()
  const combineGoals = usePlanPreference("PlanCombineGoals")
  const fewerRaids = usePlanPreference("PlanFewerRaids")
  const raidableOnly = usePlanPreference("PlanRaidableOnly")
  /** The slider while it is dragged. */
  const [previewEnergy, setPreviewEnergy] = useState<number | null>(null)
  // Every edit, so a write after a failed one still sends what the failed one carried. The ref is
  // what writes read; the state is what the dialog shows.
  const latest = useRef(noEdits)
  const [edits, setEdits] = useState(noEdits)

  const persist = (next: Partial<Edits>) => {
    latest.current = { ...latest.current, ...next }
    const { values, locations } = latest.current
    setEdits(latest.current)
    write((stored) => ({
      ...stored,
      ...values,
      ...(locations.length > 0 && {
        excludedRaidLocations: withLocationEdits(stored, locations),
      }),
    })).catch(onError)
  }
  const persistValues = (values: EditedValues) =>
    persist({ values: { ...latest.current.values, ...values } })

  const settingsStatus: ReadState<unknown>["status"] = loading
    ? "loading"
    : failed
      ? "error"
      : "ready"
  // The saved value until it is edited, even when the energy ladder no longer offers it.
  const savedEnergy = edits.values.dailyEnergy ?? settings.dailyEnergy
  const xpIncome = xpIncomeOf({ ...settings, ...edits.values })
  const track = (
    setting: PlanningSettingChange["setting"],
    value: PlanningSettingChange["value"]
  ) => {
    captureEvent({ type: "planning_setting_changed", setting, value })
  }

  return {
    /** Whether the account's settings are here: until then the values below are the defaults. */
    settingsStatus,
    retrySettings: retry,
    dailyEnergy: previewEnergy ?? savedEnergy,
    /** Moves the shown value only; `commitDailyEnergy` saves it (the slider's release). */
    previewDailyEnergy: setPreviewEnergy,
    commitDailyEnergy: (energy: number) => {
      setPreviewEnergy(null)
      if (energy !== savedEnergy) persistValues({ dailyEnergy: energy })
    },
    xpBookRarity: normalizeXpBookRarity(
      edits.values.xpBookRarity ?? settings.xpBookRarity
    ),
    changeXpBookRarity: (rarity: Rarity) => {
      persistValues({ xpBookRarity: rarity })
    },
    xpIncome,
    /** Replaces the whole income, so it must start from the stored one (`settingsStatus`). */
    changeXpIncome: (income: XpIncome) => {
      const mode = xpIncomeMode(income)
      if (mode !== xpIncomeMode(xpIncome)) track("xpIncome", mode)
      persistValues({ xpIncome: income })
    },
    combineGoals: combineGoals.on,
    changeCombineGoals: (on: boolean) => {
      track("raidOrder", on ? "combined" : "byPriority")
      combineGoals.setOn(on).catch(onError)
    },
    fewerRaids: fewerRaids.on,
    changeFewerRaids: (on: boolean) => {
      track("fewerRaids", on ? "on" : "off")
      fewerRaids.setOn(on).catch(onError)
    },
    raidableOnly: raidableOnly.on,
    changeRaidableOnly: (on: boolean) => {
      track("raidableOnly", on ? "on" : "off")
      raidableOnly.setOn(on).catch(onError)
    },
    excludedLocations: withLocationEdits(settings, edits.locations),
    changeLocationAllowed: (cell: RaidLocation, allowed: boolean) => {
      track("raidLocations", allowed ? "allowed" : "leftOut")
      persist({ locations: [...latest.current.locations, { cell, allowed }] })
    },
    allowAllLocations: () => {
      track("raidLocations", "allowed")
      persist({ locations: ["allowAll"] })
    },
  }
}
