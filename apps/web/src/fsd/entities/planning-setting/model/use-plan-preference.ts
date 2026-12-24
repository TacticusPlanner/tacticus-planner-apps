import { useCallback, useRef, useState } from "react"

import { hasPreference, withPreference } from "./types"
import type { UserPreference } from "./types"
import { usePlanningSettings } from "./use-planning-settings"
import { useSettingsWriter } from "./use-settings-writer"

/**
 * One on/off planning setting for a control that changes it. `on` is the picked value while it saves,
 * then the stored one, so a failed save turns the control back; plans read the stored value only
 * (`useStoredPlanRaidSettings`). `setOn` rejects when the save fails.
 */
export function usePlanPreference(flag: UserPreference): {
  on: boolean
  setOn: (on: boolean) => Promise<void>
} {
  const { settings } = usePlanningSettings()
  const write = useSettingsWriter()
  const [pending, setPending] = useState<boolean | null>(null)
  const latest = useRef(0)

  const setOn = useCallback(
    async (on: boolean) => {
      latest.current += 1
      const change = latest.current
      setPending(on)
      await write((stored) => withPreference(stored, flag, on)).finally(() => {
        // An earlier change finishing must not show its value over a later pick.
        if (latest.current === change) setPending(null)
      })
    },
    [write, flag]
  )
  return { on: pending ?? hasPreference(settings, flag), setOn }
}
