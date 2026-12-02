import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"

import {
  confirmGuildClaim,
  confirmGuildClaims,
  guildQueries,
  invalidateGuildMembers,
  rejectGuildClaim,
  setGuildPlayerName,
} from "@/entities/guild"
import type { ConfirmGuildClaimsResult } from "@/entities/guild"
import { apiIssue } from "@/shared/api"

import type { GuildPlayerRow } from "./guild-player-rows"

export type GuildPlayerNotice =
  | { kind: "claimChanged" }
  | { kind: "actionError" }
  | { kind: "confirmedAll"; confirmed: number; skipped: number }

/**
 * The card's claim and name actions. Nothing is optimistic: every success refreshes the players and the
 * current guild, and a decision shows only once the server confirmed it. A player's actions are disabled
 * while one of them runs.
 */
export function useGuildPlayerActions() {
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set())
  const [notice, setNotice] = useState<GuildPlayerNotice | null>(null)

  const handleFailure = async (error: unknown) => {
    if (apiIssue(error, "guildClaimChanged")) {
      setNotice({ kind: "claimChanged" })
      await queryClient.invalidateQueries({
        queryKey: guildQueries.players().queryKey,
      })
      return
    }

    if (apiIssue(error, "guildVerificationRequired")) {
      // The caller lost the right to manage members; the guild's flags hide the card.
      await queryClient.invalidateQueries({
        queryKey: guildQueries.current().queryKey,
      })
      return
    }

    setNotice({ kind: "actionError" })
  }

  const run = async (
    playerIds: string[],
    action: () => Promise<void>
  ): Promise<boolean> => {
    setBusy((current) => new Set([...current, ...playerIds]))
    setNotice(null)
    // No `finally`: React Compiler cannot lower it, so the release runs after the try on both paths.
    let succeeded = true
    try {
      await action()
      await invalidateGuildMembers(queryClient)
    } catch (error) {
      succeeded = false
      await handleFailure(error)
    }
    setBusy((current) => {
      const next = new Set(current)
      for (const id of playerIds) next.delete(id)
      return next
    })
    return succeeded
  }

  return {
    busy,
    notice,
    dismissNotice: () => setNotice(null),
    confirm: (row: GuildPlayerRow) => {
      const reference = row.reference
      return reference
        ? run([row.playerId], () => confirmGuildClaim(reference))
        : Promise.resolve(false)
    },
    reject: (row: GuildPlayerRow) => {
      const reference = row.reference
      return reference
        ? run([row.playerId], () => rejectGuildClaim(reference))
        : Promise.resolve(false)
    },
    confirmAll: async (rows: GuildPlayerRow[]) => {
      const outcome: { result?: ConfirmGuildClaimsResult } = {}
      const done = await run(
        rows.map((row) => row.playerId),
        async () => {
          outcome.result = await confirmGuildClaims(
            rows.flatMap((row) => (row.reference ? [row.reference] : []))
          )
        }
      )
      if (done && outcome.result) {
        const { confirmed, skipped } = outcome.result
        setNotice({
          kind: "confirmedAll",
          confirmed: confirmed.length,
          skipped: skipped.length,
        })
      }
      return done
    },
    /** Saves a name; the editor keeps the typed text and shows the error when it throws. */
    saveName: async (row: GuildPlayerRow, name: string) => {
      setBusy((current) => new Set([...current, row.playerId]))
      // No `finally` (see `run`): the release runs on both paths, then a failure is rethrown.
      const stored = name.trim() || null
      let failure: { error: unknown } | null = null
      try {
        await setGuildPlayerName(row.playerId, stored)
        await invalidateGuildMembers(queryClient)
      } catch (error) {
        failure = { error }
        if (apiIssue(error, "guildVerificationRequired")) {
          await queryClient.invalidateQueries({
            queryKey: guildQueries.current().queryKey,
          })
        }
      }
      setBusy((current) => {
        const next = new Set(current)
        next.delete(row.playerId)
        return next
      })
      if (failure) throw failure.error
    },
  }
}

export type GuildPlayerActions = ReturnType<typeof useGuildPlayerActions>
