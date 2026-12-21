import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import type { QueryClient } from "@tanstack/react-query"

import { ApiError, apiIssue } from "@/shared/api"

import {
  setGuildRaidSettings,
  withTokens,
} from "../api/guild-raid-settings.api"
import type { GuildRaidSettings } from "../api/guild-raid-settings.api"
import {
  guildRaidSettingsKeys,
  guildRaidSettingsQueries,
} from "../api/guild-raid-settings.queries"

/** How the last run of changes ended: `failed` put the stored values back, `conflict` shows another leader's. */
type GuildRaidSettingsSaveState = "idle" | "failed" | "conflict"

type Pending = { next: GuildRaidSettings; run: number }

/** The saves on their way, shared by every card that edits the settings: they are one document on one revision. */
type SaveQueue = {
  /** The last settings the API stored, the base of every queued save. */
  stored: GuildRaidSettings | null
  queued: number
  /** Bumped by a failure, so the changes queued behind it are dropped. */
  run: number
  /** How the last failure ended, shown by a card whose change it dropped. */
  failure: "failed" | "conflict"
}

const queues = new WeakMap<QueryClient, SaveQueue>()

function queueOf(client: QueryClient): SaveQueue {
  let queue = queues.get(client)
  if (!queue) {
    queue = { stored: null, queued: 0, run: 0, failure: "failed" }
    queues.set(client, queue)
  }
  return queue
}

/**
 * Saves the Guild Raid settings as each field changes (no Save button). A change shows at once in the
 * cached settings; the saves go out one after another through one mutation scope, each on the revision
 * the previous one returned, so a quick run of changes never conflicts with itself. A failure puts the
 * last stored settings back and drops the changes queued behind it; a 409 shows the stored settings.
 * The queue is shared, so a change made on one card while another's save is out starts from its result.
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

  const mutation = useMutation({
    scope: { id: "guild-raid-settings" },
    mutationFn: async ({ next, run: at }: Pending) => {
      const queue = queueOf(queryClient)
      const base = queue.stored
      if (at !== queue.run || !base) return null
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
      const queue = queueOf(queryClient)
      if (!result) {
        // Dropped behind a failure, maybe another card's: this card's change is undone too, so say so here.
        setState(queue.failure)
        return
      }
      const before = queue.stored
      queue.stored = result
      onStored?.(result, before)
    },
    onError: (error) => {
      const queue = queueOf(queryClient)
      queue.run += 1
      if (
        error instanceof ApiError &&
        error.status === 409 &&
        apiIssue(error, "concurrency")
      ) {
        queue.failure = "conflict"
        if (error.current !== undefined) {
          queue.stored = withTokens(error.current as GuildRaidSettings)
        } else {
          queue.stored = null
          void queryClient.invalidateQueries({ queryKey: key })
        }
      } else {
        queue.failure = "failed"
      }
      setState(queue.failure)
    },
    onSettled: () => {
      const queue = queueOf(queryClient)
      queue.queued -= 1
      if (queue.queued === 0 && queue.stored) {
        queryClient.setQueryData(key, queue.stored)
      }
    },
  })

  const change = (
    update: (current: GuildRaidSettings) => GuildRaidSettings
  ) => {
    const current = queryClient.getQueryData<GuildRaidSettings>(key)
    if (!current) return
    const queue = queueOf(queryClient)
    if (queue.queued === 0) queue.stored = current
    const next = update(current)
    queryClient.setQueryData(key, next)
    setState("idle")
    queue.queued += 1
    mutation.mutate({ next, run: queue.run })
  }

  return {
    query: guildRaidSettingsQueries.settings(),
    change,
    state,
    saving: mutation.isPending,
  }
}
