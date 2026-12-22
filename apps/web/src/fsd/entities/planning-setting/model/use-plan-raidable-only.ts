import { useCallback, useRef, useState } from "react"
import { useIsAuthenticated } from "@azure/msal-react"
import { useQuery } from "@tanstack/react-query"

import { planningSettingsQueries } from "../api/planning-settings.queries"
import { hasPreference, withPreference } from "./types"
import type { PlanningSettings } from "./types"
import { useSettingsWriter } from "./use-settings-writer"

const FLAG = "PlanRaidableOnly" as const

const selectRaidableOnly = (settings: PlanningSettings) =>
  hasPreference(settings, FLAG)

/**
 * The account's stored "Raidable only" (spec: plan-raidable-only), off by default. `ready` is false
 * while the settings load, so a plan can wait instead of showing a date it then moves; a failed read
 * is ready with the default.
 */
export function useStoredPlanRaidableOnly(): { on: boolean; ready: boolean } {
  const isAuthenticated = useIsAuthenticated()
  const query = useQuery({
    ...planningSettingsQueries.current(),
    enabled: isAuthenticated,
    select: selectRaidableOnly,
  })
  return {
    on: query.data ?? false,
    ready: !isAuthenticated || !query.isPending,
  }
}

/**
 * "Raidable only" for a control that changes it. `on` is the picked value while it saves, then the
 * stored one, so a failed save turns the control back; plans read the stored value only. `setOn`
 * rejects when the save fails.
 */
export function usePlanRaidableOnly(): {
  on: boolean
  setOn: (on: boolean) => Promise<void>
} {
  const stored = useStoredPlanRaidableOnly()
  const write = useSettingsWriter()
  const [pending, setPending] = useState<boolean | null>(null)
  const latest = useRef(0)

  const setOn = useCallback(
    async (on: boolean) => {
      latest.current += 1
      const change = latest.current
      setPending(on)
      await write((settings) => withPreference(settings, FLAG, on)).finally(
        () => {
          // An earlier change finishing must not show its value over a later pick.
          if (latest.current === change) setPending(null)
        }
      )
    },
    [write]
  )
  return { on: pending ?? stored.on, setOn }
}
