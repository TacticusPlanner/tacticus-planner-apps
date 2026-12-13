import { useRef, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { ApiError, apiIssue } from "@/shared/api"

import { setGuildRaidSettings } from "../api/guild-raid-settings.api"
import type { GuildRaidSettings } from "../api/guild-raid-settings.api"
import {
  guildRaidSettingsKeys,
  guildRaidSettingsQueries,
} from "../api/guild-raid-settings.queries"

/** How the last run of changes ended: `failed` put the stored values back, `conflict` shows another leader's. */
type GuildRaidSettingsSaveState = "idle" | "failed" | "conflict"

type Pending = { next: GuildRaidSettings; run: number }

/**
 * Saves the Guild Raid settings as each field changes (no Save button). A change shows at once in the
 * cached settings; the saves go out one after another through one mutation scope, each on the revision
 * the previous one returned, so a quick run of changes never conflicts with itself. A failure puts the
 * last stored settings back and drops the changes queued behind it; a 409 shows the stored settings.
 * `onStored` hears each stored result with the settings stored before it.
 */
export function useSaveGuildRaidSettings({
  onStored,
}: {
  onStored?: (
    stored: GuildRaidSettings,
    before: GuildRaidSettings | null
  ) => void
} = {}) {
  const queryClient = useQueryClient()
  const key = guildRaidSettingsKeys.settings()
  const [state, setState] = useState<GuildRaidSettingsSaveState>("idle")
  // The last settings the API stored, the base of every queued save.
  const stored = useRef<GuildRaidSettings | null>(null)
  const queued = useRef(0)
  // Bumped by a failure, so the changes queued behind it are dropped.
  const run = useRef(0)

  const mutation = useMutation({
    scope: { id: "guild-raid-settings" },
    mutationFn: async ({ next, run: at }: Pending) => {
      const base = stored.current
      if (at !== run.current || !base) return null
      return setGuildRaidSettings({
        revision: base.revision,
        firstPage: next.firstPage,
        hiddenPages: next.hiddenPages,
        privacy: next.privacy,
        defaultFilter: next.defaultFilter,
        tokens: next.tokens,
      })
    },
    onSuccess: (result) => {
      if (!result) return
      const before = stored.current
      stored.current = result
      onStored?.(result, before)
    },
    onError: (error) => {
      run.current += 1
      if (
        error instanceof ApiError &&
        error.status === 409 &&
        apiIssue(error, "concurrency")
      ) {
        setState("conflict")
        if (error.current !== undefined) {
          stored.current = error.current as GuildRaidSettings
        } else {
          stored.current = null
          void queryClient.invalidateQueries({ queryKey: key })
        }
      } else {
        setState("failed")
      }
    },
    onSettled: () => {
      queued.current -= 1
      if (queued.current === 0 && stored.current) {
        queryClient.setQueryData(key, stored.current)
      }
    },
  })

  const change = (
    update: (current: GuildRaidSettings) => GuildRaidSettings
  ) => {
    const current = queryClient.getQueryData<GuildRaidSettings>(key)
    if (!current) return
    if (queued.current === 0) stored.current = current
    const next = update(current)
    queryClient.setQueryData(key, next)
    setState("idle")
    queued.current += 1
    mutation.mutate({ next, run: run.current })
  }

  return {
    query: guildRaidSettingsQueries.settings(),
    change,
    state,
    saving: mutation.isPending,
  }
}
