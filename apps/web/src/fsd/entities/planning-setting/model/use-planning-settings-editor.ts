import { useRef, useState } from "react"

import type { Rarity } from "@workspace/game-domain"

import { normalizeXpBookRarity } from "./types"
import type { PlanningSettings } from "./types"
import { usePlanRaidableOnly } from "./use-plan-raidable-only"
import { usePlanningSettings } from "./use-planning-settings"
import { useSettingsWriter } from "./use-settings-writer"

type Edit = Pick<PlanningSettings, "dailyEnergy" | "xpBookRarity">

/**
 * The Planning settings dialog's values, saved as they change (style guide rule 3: planner-only
 * settings have no Save button). Writes run one at a time, each starting from what the previous
 * one stored (`useSettingsWriter`), so two quick edits never conflict with each other. `onError`
 * gets the failure of a write. After one, energy and rarity stay as edited so the player can try
 * again; "Raidable only" turns back to the stored value the plans follow.
 */
export function usePlanningSettingsEditor(onError: (error: unknown) => void) {
  const { settings } = usePlanningSettings()
  const write = useSettingsWriter()
  const raidableOnly = usePlanRaidableOnly()
  // The saved value until it is edited, even when the energy ladder no longer offers it.
  const [dailyEnergy, setDailyEnergy] = useState(settings.dailyEnergy)
  const [xpBookRarity, setXpBookRarity] = useState<Rarity>(() =>
    normalizeXpBookRarity(settings.xpBookRarity)
  )
  // Every edited value, so a write after a failed one still sends what the failed one carried.
  const edited = useRef<Partial<Edit>>({})

  const persist = (edit: Partial<Edit>) => {
    edited.current = { ...edited.current, ...edit }
    const values = edited.current
    write((stored) => ({ ...stored, ...values })).catch(onError)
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
    raidableOnly: raidableOnly.on,
    changeRaidableOnly: (on: boolean) => {
      raidableOnly.setOn(on).catch(onError)
    },
  }
}
