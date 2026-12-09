import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { InfoIcon } from "lucide-react"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { formatEventCountdown } from "@/shared/lib"
import { AllowedFactionsChip, HintTrigger } from "@/shared/ui"

import type { QuestInstanceState } from "../model/use-quest-instance"
import { HeroShards } from "./quest-hero-payoff"

/** Whether the player owns the shown hero and their current shards; null without synced data. */
export type QuestHeroOwnership = { owned: boolean; shards: number } | null

/** The allowed and enemy factions as two chips in one row (a phone keeps them side by side). */
function QuestFactions({
  allowed,
  enemies,
}: {
  allowed: readonly string[]
  enemies: readonly string[]
}) {
  const { t } = useTranslation("quest")
  if (allowed.length === 0 && enemies.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <AllowedFactionsChip
        data-testid="quest-header-allowed"
        factions={allowed}
        shortOnPhone
      />
      <AllowedFactionsChip
        data-testid="quest-header-enemies"
        factions={enemies}
        heading={t("header.enemies")}
        short={t("header.enemiesShort")}
        shortOnPhone
      />
    </div>
  )
}

/** "Owned · 59 [shard]" (or "Not owned"), or a sync hint without player data. */
function QuestOwnership({
  heroId,
  ownership,
}: {
  heroId: string
  ownership: QuestHeroOwnership
}) {
  const { t } = useTranslation("quest")
  return (
    <span
      className="inline-flex items-center gap-x-1.5"
      data-testid="quest-header-ownership"
    >
      {ownership ? (
        <>
          <span>{t(ownership.owned ? "header.owned" : "header.notOwned")}</span>
          <span aria-hidden>·</span>
          <HeroShards heroId={heroId} shards={ownership.shards} />
        </>
      ) : (
        t("header.noPlayerData")
      )}
    </span>
  )
}

/** "Ends in …" while the quest runs, "Starts in …" before it. */
function QuestCountdown({
  instance,
  nowMs,
}: {
  instance: { phase: string; entry: { startUtc: string; endUtc: string } }
  nowMs: number
}) {
  const { t, i18n } = useTranslation("quest")
  const running = instance.phase === "running"
  const when = formatEventCountdown(
    Date.parse(running ? instance.entry.endUtc : instance.entry.startUtc),
    nowMs,
    i18n.language
  )
  return (
    <span
      className="text-sm text-muted-foreground"
      data-testid="quest-header-countdown"
    >
      {running ? t("status.endsIn", { when }) : t("status.startsIn", { when })}
    </span>
  )
}

/**
 * The Quest tab's header: the featured hero (localized name, owned or not and shards with the hero's
 * shard icon, and the payoff row: where the quest's shards take them), the allowed and enemy
 * factions, the lineup rule, and for the current quest its countdown, a claim-window warning, or a
 * preview label. The portrait and the dates live in the quest picker above it (feedback round 2:
 * no duplicated info). `browsing` (another quest picked) drops the countdown. An unresolved hero id
 * shows the raw id. The quest picker sits in the page toolbar.
 */
export function QuestHeader({
  state,
  heroId,
  heroName,
  ownership,
  allowedFactionIds,
  enemyFactionIds,
  browsing,
  payoff = null,
}: {
  state: QuestInstanceState
  heroId: string | null
  /** The catalog name when the id resolves, else undefined (raw id shown, no portrait). */
  heroName: string | undefined
  ownership: QuestHeroOwnership
  allowedFactionIds: readonly string[]
  enemyFactionIds: readonly string[]
  browsing: boolean
  /** Where the quest's shards take the hero, flowing after the owned shards in one row, or null. */
  payoff?: ReactNode
}) {
  const { t, i18n } = useTranslation(["quest", "characters"])

  if (state.status === "loading" && !browsing) {
    return (
      <Skeleton className="h-20 w-full" data-testid="quest-header-loading" />
    )
  }
  if (state.status === "error" && !browsing) {
    return (
      <Alert data-testid="quest-header-error" variant="destructive">
        <AlertDescription className="flex flex-wrap items-center gap-3">
          {t("quest:status.error")}
          <Button onClick={state.retry} size="sm" variant="outline">
            {t("quest:status.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }
  const instance = state.status === "ready" && !browsing ? state.instance : null
  if (!heroId) {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="quest-header-none"
      >
        {t("quest:status.none")}
      </p>
    )
  }

  const name = heroName
    ? t(`characters:${heroId}`, { defaultValue: heroName })
    : heroId
  const nowMs = state.status === "ready" ? state.nowMs : 0

  // Two rows (feedback round 3: less height, no empty right side on desktop): the name with the
  // countdown, then owned shards and the payoff in one flowing row. The faction chips sit on the right
  // on a wide screen, under the rows on a phone.
  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="quest-header">
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="font-semibold" data-testid="quest-header-hero">
              {name}
            </p>
            <HintTrigger
              className="text-muted-foreground"
              data-testid="quest-header-rule"
              hint={t("quest:header.rule", { hero: name })}
              label={t("quest:header.ruleLabel")}
              touchTarget
            >
              <InfoIcon aria-hidden className="size-icon-sm" />
            </HintTrigger>
            {instance?.phase === "preview" ? (
              <Badge data-testid="quest-header-preview" variant="outline">
                {t("quest:status.preview")}
              </Badge>
            ) : null}
            {instance && instance.phase !== "claim" ? (
              <QuestCountdown instance={instance} nowMs={nowMs} />
            ) : null}
          </div>
          <div
            className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted-foreground"
            data-testid="quest-header-row"
          >
            <QuestOwnership heroId={heroId} ownership={ownership} />
            {payoff}
          </div>
        </div>
        <QuestFactions allowed={allowedFactionIds} enemies={enemyFactionIds} />
      </div>
      {instance?.phase === "claim" ? (
        <Alert data-testid="quest-header-claim">
          <AlertDescription>
            {t("quest:status.claim", {
              when: formatEventCountdown(
                instance.claimEndMs,
                nowMs,
                i18n.language
              ),
            })}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
