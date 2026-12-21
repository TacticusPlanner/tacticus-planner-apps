import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { toast } from "@workspace/ui/lib/toast"

import type { GuildRaidTokens as GuildTokensSettings } from "@/entities/guild-raid/setting"
import { usePlanningSettings } from "@/entities/planning-setting"
import type {
  GuildRaidTokensView,
  PlanningSettings,
} from "@/entities/planning-setting"
import { apiIssue } from "@/shared/api"

import { effectiveTokenBands } from "./tokens-view"
import type { TokenBands, TokensColourBy } from "./tokens-view"

type GuildBands = Pick<
  GuildTokensSettings,
  "fullSpendAt" | "warnBelow" | "allowPersonalBands"
>

/** The settings the next save starts from after `error`: read again after a conflict, else still `base`. */
async function baseAfter(
  error: unknown,
  base: PlanningSettings,
  reload: () => Promise<PlanningSettings>
): Promise<PlanningSettings> {
  return apiIssue(error, "concurrency") ? reload().catch(() => base) : base
}

/**
 * The viewer's Tokens view (spec: guild-performance-tokens): Colour by and, when the guild allows them, their own
 * bands, kept in their user settings. A change shows at once; the saves go out one after another, each on the
 * revision the previous one returned. A failed save shows a toast; once no save is left, the stored view shows
 * again, so a failure never drops a newer change that is still on its way. After a 409 the settings are read again,
 * so the saves behind it go out on the current revision. Until the settings are read there is nothing to save onto,
 * so `ready` is off and changes are ignored.
 */
export function useTokensView(guild: GuildBands) {
  const { t } = useTranslation("guildPerformance")
  const { settings, loading, failed, save, reload } = usePlanningSettings()
  const ready = !loading && !failed
  const [shown, setShown] = useState<GuildRaidTokensView | null>(null)
  // The settings the next save starts from, and how many saves are still out.
  const stored = useRef<PlanningSettings>(settings)
  const inFlight = useRef(0)
  const queue = useRef<Promise<void>>(Promise.resolve())

  const view = shown ?? settings.guildRaidTokens
  const bands = effectiveTokenBands(guild, view)

  const change = (next: GuildRaidTokensView) => {
    if (!ready) return
    setShown(next)
    if (inFlight.current === 0) stored.current = settings
    inFlight.current += 1
    queue.current = queue.current.then(async () => {
      try {
        stored.current = await save({
          ...stored.current,
          guildRaidTokens: next,
        })
      } catch (error) {
        stored.current = await baseAfter(error, stored.current, reload)
        toast.error(t("tokens.saveFailed"))
      }
      // After the catch rather than in a `finally`, which the React Compiler can't compile.
      inFlight.current -= 1
      if (inFlight.current === 0) setShown(null)
    })
  }

  return {
    /** Whether the viewer's settings are read, so a change can be saved. */
    ready,
    colourBy: view.colourBy,
    bands,
    /** Whether the steppers save the viewer's own bands; off, they show the guild's, disabled. */
    canSetBands: guild.allowPersonalBands,
    setColourBy: (colourBy: TokensColourBy) => change({ ...view, colourBy }),
    setBands: (next: TokenBands) => {
      if (!guild.allowPersonalBands) return
      change({ ...view, ...next })
    },
    /** Drops the viewer's own bands, back to the guild's. */
    clearOwnBands: () =>
      change({ ...view, fullSpendAt: null, warnBelow: null }),
  }
}
