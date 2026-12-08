import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import { energyIcon, powerIcon } from "@workspace/game-catalog"
import type { CampaignBattleStorageModel } from "@workspace/game-catalog"
import { UsersIcon } from "lucide-react"

import { NpcPortrait } from "@/entities/npc"
import { useNumberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import {
  battleDrop,
  battleNode,
  campaignPath,
  visibleEnemies,
} from "../../model/campaigns/campaign-library"

/**
 * One battle of a campaign: its number, what it drops, its energy, unit slots and enemy power, and
 * the enemies it fields. The row is a link that opens the battle (`?battle=`) in the campaign battle
 * dialog, where each enemy shows its level and stats.
 */
export function CampaignBattleRow({
  slug,
  battle,
  rewards,
}: {
  slug: string
  battle: CampaignBattleStorageModel
  rewards: EventRewardFormat
}) {
  const { t } = useTranslation("library")
  const number = useNumberFormat()
  const percent = useNumberFormat({ style: "percent" })
  const node = battleNode(battle)
  const drop = battleDrop(battle)
  const dropDisplay = drop ? rewards.reward(drop.id) : undefined
  const { shown: shownEnemies, hidden: hiddenEnemies } = visibleEnemies(
    battle.detailedEnemyTypes
  )

  return (
    <Link
      aria-haspopup="dialog"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border interactive-surface p-3"
      preventScrollReset
      replace
      to={campaignPath(slug, battle.id)}
    >
      <span className="w-20 shrink-0 text-sm font-semibold tabular-nums">
        {t("campaigns.battle", { node })}
      </span>
      <span className="flex min-w-0 flex-1 basis-48 items-center gap-2 text-sm">
        {drop && dropDisplay ? (
          <>
            {dropDisplay.iconUrl === undefined ? null : (
              <EntityIcon
                alt=""
                className="shrink-0"
                size="icon-lg"
                src={dropDisplay.iconUrl}
              />
            )}
            <span className="min-w-0">
              {drop.amount
                ? t("campaigns.dropAmount", {
                    name: dropDisplay.label,
                    amount: number.format(drop.amount.max),
                  })
                : dropDisplay.label}
              {drop.chance === undefined ? null : (
                <span className="text-muted-foreground">
                  {" "}
                  {t(
                    drop.amount
                      ? "campaigns.dropExtraChance"
                      : "campaigns.dropChance",
                    { percent: percent.format(drop.chance) }
                  )}
                </span>
              )}
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">{t("campaigns.noDrop")}</span>
        )}
      </span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
        <span className="inline-flex items-center gap-1">
          <EntityIcon alt="" size="icon" src={energyIcon()} />
          {t("campaigns.energy", {
            count: battle.energyCost,
            formatted: number.format(battle.energyCost),
          })}
        </span>
        <span className="inline-flex items-center gap-1">
          <UsersIcon aria-hidden className="size-icon" />
          {t("campaigns.slots", {
            count: battle.slots,
            formatted: number.format(battle.slots),
          })}
        </span>
        {battle.enemyPower > 0 ? (
          <span className="inline-flex items-center gap-1">
            <EntityIcon alt="" size="icon" src={powerIcon()} />
            {t("campaigns.power", { power: number.format(battle.enemyPower) })}
          </span>
        ) : null}
      </span>
      <ul
        aria-label={t("campaigns.enemies", {
          count: battle.enemiesTotal,
          formatted: number.format(battle.enemiesTotal),
        })}
        className="flex flex-wrap items-center gap-2"
      >
        {shownEnemies.map((enemy, index) => (
          <li
            className="inline-flex items-center gap-1"
            // The same NPC can appear twice at different ranks.
            key={`${enemy.id}-${index}`}
          >
            <NpcPortrait
              name={enemy.name}
              size="portrait-sm"
              variationId={enemy.id}
            />
            {enemy.count > 1 ? (
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                ×{number.format(enemy.count)}
              </span>
            ) : null}
          </li>
        ))}
        {hiddenEnemies > 0 ? (
          // Plain text: the row is a link, the list's label gives the total and the dialog lists all.
          <li className="text-xs font-semibold text-muted-foreground tabular-nums">
            {t("campaigns.moreEnemies", {
              count: hiddenEnemies,
              formatted: number.format(hiddenEnemies),
            })}
          </li>
        ) : null}
      </ul>
    </Link>
  )
}
