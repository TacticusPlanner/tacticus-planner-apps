import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { guildQueries, setGuildRaidAccess } from "@/entities/guild"
import type {
  GuildRaidAccessLevel,
  GuildRaidAccessSettings,
  RegisteredGuild,
} from "@/entities/guild"
import { guildRaidSettingsQueries } from "@/entities/guild-raid/setting"
import type { GuildRaidSettings } from "@/entities/guild-raid/setting"
import { apiIssue } from "@/shared/api"

type Role = keyof GuildRaidAccessSettings

/**
 * The Raid access card's levels. A choice saves at once (planner settings have no Save button), except Members
 * "Whole guild", which waits for `confirm`. While a save runs the card shows the chosen levels; a failure puts the
 * stored ones back, and a 403 refreshes the guild so the controls go away.
 *
 * The levels are part of the Guild Raid settings and share their revision: a save sends the cached one, in the
 * settings saves' mutation scope so the two never race, and caches the revision it gets back. A 409 means another
 * leader changed the settings: they are read again.
 */
export function useGuildRaidAccessForm(
  guild: RegisteredGuild,
  onGuildUpdated: (guild: RegisteredGuild) => void
) {
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState<GuildRaidAccessSettings | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [failed, setFailed] = useState(false)
  const settings = guildRaidSettingsQueries.settings()
  const mutation = useMutation({
    scope: { id: "guild-raid-settings" },
    mutationFn: async (levels: GuildRaidAccessSettings) => {
      const { revision } = await queryClient.query({
        ...settings,
        staleTime: "static",
      })
      return setGuildRaidAccess({ ...levels, revision })
    },
  })
  const levels = saving ?? guild.raidAccess

  const save = (next: GuildRaidAccessSettings) => {
    setFailed(false)
    setSaving(next)
    mutation.mutate(next, {
      onSuccess: (result) => {
        queryClient.setQueryData<GuildRaidSettings>(
          settings.queryKey,
          (current) => current && { ...current, revision: result.revision }
        )
        void queryClient.invalidateQueries({ queryKey: settings.queryKey })
        onGuildUpdated({
          ...guild,
          raidAccess: result.raidAccess,
          callerRaidAccess: result.callerRaidAccess,
        })
      },
      onError: (error) => {
        if (apiIssue(error, "guildVerificationRequired")) {
          void queryClient.invalidateQueries({
            queryKey: guildQueries.current().queryKey,
          })
          return
        }

        if (apiIssue(error, "concurrency")) {
          void queryClient.invalidateQueries({ queryKey: settings.queryKey })
          void queryClient.invalidateQueries({
            queryKey: guildQueries.current().queryKey,
          })
        }
        setFailed(true)
      },
      onSettled: () => setSaving(null),
    })
  }

  return {
    levels,
    pending: mutation.isPending,
    /** The last save failed and the stored levels are shown again. */
    failed,
    /** The Members "Whole guild" confirmation is open. */
    confirming,
    choose: (role: Role, level: GuildRaidAccessLevel) => {
      if (level === levels[role]) return
      if (role === "member" && level === "WholeGuild") {
        setConfirming(true)
        return
      }
      save({ ...levels, [role]: level })
    },
    confirm: () => {
      setConfirming(false)
      save({ ...levels, member: "WholeGuild" })
    },
    cancel: () => setConfirming(false),
  }
}
