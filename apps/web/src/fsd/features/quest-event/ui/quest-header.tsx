import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { InfoIcon } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import {
  formatDateRangeParts,
  formatEventCountdown,
  useDateLocale,
  numberFormat,
} from "@/shared/lib"
import {
  AllowedFactionsChip,
  EntityIcon,
  EventIcon,
  HintTrigger,
} from "@/shared/ui"

import type { QuestInstanceState } from "../model/use-quest-instance"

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

/**
 * The Quest tab's header: the featured hero (portrait, localized name, owned or not and shards, and
 * the payoff row: where the quest's shards take them), the
 * allowed and enemy factions, the lineup rule, and for the current quest its window and countdown,
 * a claim-window warning, or a preview label. `browsing` (another quest picked) drops the window and
 * countdown. An unresolved hero id shows the raw id with no portrait. The quest picker sits in the page toolbar.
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
  /** The row under the shards saying where the quest's shards take the hero, or null. */
  payoff?: ReactNode
}) {
  const { t, i18n } = useTranslation(["quest", "characters"])
  const dateLocale = useDateLocale()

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
  const icon = heroName ? characterIcon(heroId as UnitId) : undefined
  const number = numberFormat(i18n.language)
  const nowMs = state.status === "ready" ? state.nowMs : 0

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="quest-header">
      <div className="flex min-w-0 items-start gap-3">
        {icon ? (
          <EntityIcon
            size="portrait-md"
            alt=""
            className="shrink-0 rounded-full"
            src={icon}
          />
        ) : (
          <EventIcon
            size="icon-2xl"
            className="shrink-0"
            definitionId={instance?.entry.definitionId ?? ""}
            definitionType="Quest"
          />
        )}
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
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
          </div>
          <p
            className="text-sm text-muted-foreground"
            data-testid="quest-header-ownership"
          >
            {ownership
              ? t(
                  ownership.owned
                    ? "quest:header.owned"
                    : "quest:header.notOwned",
                  { shards: number.format(ownership.shards) }
                )
              : t("quest:header.noPlayerData")}
          </p>
          {payoff}
          {instance ? (
            <p className="text-sm text-muted-foreground">
              {t(
                "quest:status.window",
                formatDateRangeParts(
                  instance.entry.startUtc,
                  instance.entry.endUtc,
                  dateLocale
                )
              )}
              {instance.phase === "claim" ? null : (
                <>
                  {" · "}
                  <span data-testid="quest-header-countdown">
                    {instance.phase === "running"
                      ? t("quest:status.endsIn", {
                          when: formatEventCountdown(
                            Date.parse(instance.entry.endUtc),
                            nowMs,
                            i18n.language
                          ),
                        })
                      : t("quest:status.startsIn", {
                          when: formatEventCountdown(
                            Date.parse(instance.entry.startUtc),
                            nowMs,
                            i18n.language
                          ),
                        })}
                  </span>
                </>
              )}
            </p>
          ) : null}
        </div>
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
      <QuestFactions allowed={allowedFactionIds} enemies={enemyFactionIds} />
    </div>
  )
}
