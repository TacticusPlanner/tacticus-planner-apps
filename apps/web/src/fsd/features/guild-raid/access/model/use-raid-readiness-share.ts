import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { guildRaidPerformanceKeys } from "@/entities/guild-raid/performance"
import {
  hasPreference,
  usePlanningSettings,
  withPreference,
} from "@/entities/planning-setting"

const FLAG = "GuildRaidHideReadiness" as const

/**
 * Whether the player shares their raid tokens and bomb readiness with their guild: on unless the account's
 * preferences hold `GuildRaidHideReadiness`. While a change saves the switch shows it; a failed save puts the stored
 * value back and sets `saveFailed`.
 */
export function useRaidReadinessShare() {
  const queryClient = useQueryClient()
  const { settings, loading, failed, retry, save } = usePlanningSettings()
  const [saving, setSaving] = useState<boolean | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)

  return {
    shared: saving ?? !hasPreference(settings, FLAG),
    loading,
    /** The settings read failed, so `shared` is the default rather than the account's. */
    failed,
    retry,
    saving: saving !== null,
    saveFailed,
    setShared: (on: boolean) => {
      setSaveFailed(false)
      setSaving(on)
      return save(withPreference(settings, FLAG, !on))
        .then(() => {
          // The guild's readiness now shows, or withholds, this player.
          void queryClient.invalidateQueries({
            queryKey: guildRaidPerformanceKeys.readiness,
          })
        })
        .catch(() => setSaveFailed(true))
        .finally(() => setSaving(null))
    },
  }
}
