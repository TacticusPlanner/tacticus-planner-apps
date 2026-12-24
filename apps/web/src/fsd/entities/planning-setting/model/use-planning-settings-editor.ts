import { useRef, useState } from "react"

import type { Rarity } from "@workspace/game-domain"

import { useAnalyticsActions } from "@/shared/analytics"
import type { AnalyticsEvent } from "@/shared/analytics"

import { withLocationAllowed } from "./raid-location-rules"
import type { RaidLocation } from "./raid-location-rules"
import { excludedLocationsOf, normalizeXpBookRarity, xpIncomeOf } from "./types"
import type { PlanningSettings } from "./types"
import { usePlanPreference } from "./use-plan-preference"
import { usePlanningSettings } from "./use-planning-settings"
import { useSettingsWriter } from "./use-settings-writer"
import { xpIncomeMode } from "./xp-income"
import type { XpIncome } from "./xp-income"

type Edit = Pick<
  PlanningSettings,
  "dailyEnergy" | "xpBookRarity" | "excludedRaidLocations" | "xpIncome"
>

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
 */
export function usePlanningSettingsEditor(onError: (error: unknown) => void) {
  const { captureEvent } = useAnalyticsActions()
  const { settings } = usePlanningSettings()
  const write = useSettingsWriter()
  const combineGoals = usePlanPreference("PlanCombineGoals")
  const fewerRaids = usePlanPreference("PlanFewerRaids")
  const raidableOnly = usePlanPreference("PlanRaidableOnly")
  // The saved value until it is edited, even when the energy ladder no longer offers it.
  const [dailyEnergy, setDailyEnergy] = useState(settings.dailyEnergy)
  const [xpBookRarity, setXpBookRarity] = useState<Rarity>(() =>
    normalizeXpBookRarity(settings.xpBookRarity)
  )
  const [excludedLocations, setExcludedLocations] = useState<RaidLocation[]>(
    () => excludedLocationsOf(settings)
  )
  const [xpIncome, setXpIncome] = useState<XpIncome>(() => xpIncomeOf(settings))
  // Every edited value, so a write after a failed one still sends what the failed one carried.
  const edited = useRef<Partial<Edit>>({})

  const persist = (edit: Partial<Edit>) => {
    edited.current = { ...edited.current, ...edit }
    const values = edited.current
    write((stored) => ({ ...stored, ...values })).catch(onError)
  }

  const changeExcluded = (locations: RaidLocation[]) => {
    setExcludedLocations(locations)
    persist({ excludedRaidLocations: locations })
  }
  const track = (
    setting: PlanningSettingChange["setting"],
    value: PlanningSettingChange["value"]
  ) => {
    captureEvent({ type: "planning_setting_changed", setting, value })
  }

  return {
    dailyEnergy,
    /** Moves the shown value only; `commitDailyEnergy` saves it (the slider's release). */
    previewDailyEnergy: setDailyEnergy,
    commitDailyEnergy: (energy: number) => {
      setDailyEnergy(energy)
      if (energy !== (edited.current.dailyEnergy ?? settings.dailyEnergy))
        persist({ dailyEnergy: energy })
    },
    xpBookRarity,
    changeXpBookRarity: (rarity: Rarity) => {
      setXpBookRarity(rarity)
      persist({ xpBookRarity: rarity })
    },
    xpIncome,
    changeXpIncome: (income: XpIncome) => {
      const mode = xpIncomeMode(income)
      if (mode !== xpIncomeMode(xpIncome)) track("xpIncome", mode)
      setXpIncome(income)
      persist({ xpIncome: income })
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
    excludedLocations,
    changeLocationAllowed: (cell: RaidLocation, allowed: boolean) => {
      track("raidLocations", allowed ? "allowed" : "leftOut")
      changeExcluded(withLocationAllowed(excludedLocations, cell, allowed))
    },
    allowAllLocations: () => {
      track("raidLocations", "allowed")
      changeExcluded([])
    },
  }
}
