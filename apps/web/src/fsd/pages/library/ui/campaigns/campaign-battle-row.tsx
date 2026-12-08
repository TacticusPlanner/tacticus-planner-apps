import type { ReactNode } from "react"
import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import {
  chanceIcon,
  deploySlotsIcon,
  energyIcon,
  powerIcon,
} from "@workspace/game-catalog"
import type { CampaignBattleStorageModel } from "@workspace/game-catalog"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { NpcPortrait } from "@/entities/npc"
import { useNumberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import {
  battleDrop,
  battleNode,
  battleNodeKind,
  campaignPath,
  visibleEnemies,
} from "../../model/campaigns/campaign-library"
import { BattleNode } from "./battle-node"

/**
 * One battle of a campaign: its number in the game's node frame, what it drops and at what rate,
 * then the enemies it fields, its enemy power and its unit slots (in fixed-width columns at the end of
 * the row, so they line up from battle to battle). Its energy shows only when it differs from the
 * campaign's (`campaignEnergy`, in the page header). The row is a link that opens the battle
 * (`?battle=`) in the campaign battle dialog, where each enemy shows its level and stats.
 */
export function CampaignBattleRow({
  slug,
  battle,
  campaignEnergy,
  rewards,
}: {
  slug: string
  battle: CampaignBattleStorageModel
  /** The energy the campaign's battles cost, shown once in the page header. */
  campaignEnergy: number | undefined
  rewards: EventRewardFormat
}) {
  const { t } = useTranslation("library")
  const number = useNumberFormat()
  // Smaller portraits on a phone keep the enemies, power and slots on one line under the drop.
  const isMobile = useIsMobile()
  const node = battleNode(battle)
  const { shown: shownEnemies, hidden: hiddenEnemies } = visibleEnemies(
    battle.detailedEnemyTypes
  )
  const boss = battle.boss
    ? {
        id: battle.boss,
        name:
          battle.detailedEnemyTypes.find((enemy) => enemy.id === battle.boss)
            ?.name ?? battle.boss,
      }
    : undefined
  return (
    <Link
      aria-haspopup="dialog"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border interactive-surface p-2 pr-3"
      preventScrollReset
      replace
      to={campaignPath(slug, battle.id)}
    >
      <BattleNode boss={boss} kind={battleNodeKind(battle)} label={node} />
      <span className="sr-only">{t("campaigns.battle", { node })}</span>
      <span className="flex min-w-0 flex-1 basis-48 items-center gap-2 text-sm">
        <BattleDrop battle={battle} rewards={rewards} />
        {campaignEnergy !== undefined &&
        battle.energyCost !== campaignEnergy ? (
          <Stat
            icon={energyIcon()}
            label={t("campaigns.energy", {
              count: battle.energyCost,
              formatted: number.format(battle.energyCost),
            })}
          >
            {number.format(battle.energyCost)}
          </Stat>
        ) : null}
      </span>
      <span className="ml-auto flex items-center gap-x-2 sm:gap-x-3">
        <ul
          aria-label={t("campaigns.enemies", {
            count: battle.enemiesTotal,
            formatted: number.format(battle.enemiesTotal),
          })}
          className="flex items-center justify-end gap-1.5 sm:gap-2"
        >
          {shownEnemies.map((enemy, index) => (
            <li
              className="inline-flex items-center gap-1"
              // The same NPC can appear twice at different ranks.
              key={`${enemy.id}-${index}`}
            >
              <NpcPortrait
                name={enemy.name}
                size={isMobile ? "portrait-xs" : "portrait-sm"}
                variationId={enemy.id}
              />
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                ×{number.format(enemy.count)}
              </span>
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
        <span className="flex w-16 shrink-0 justify-end sm:w-20">
          {battle.enemyPower > 0 ? (
            <Stat
              icon={powerIcon()}
              label={t("campaigns.power", {
                power: number.format(battle.enemyPower),
              })}
            >
              {number.format(battle.enemyPower)}
            </Stat>
          ) : null}
        </span>
        <span className="flex w-10 shrink-0 justify-end">
          <Stat
            icon={deploySlotsIcon()}
            label={t("campaigns.slots", {
              count: battle.slots,
              formatted: number.format(battle.slots),
            })}
          >
            {number.format(battle.slots)}
          </Stat>
        </span>
      </span>
    </Link>
  )
}

/** What a battle drops: the item, how many when it is guaranteed, and its drop rate (for an Elite
 *  battle that guarantees the item, the chance of one more). */
function BattleDrop({
  battle,
  rewards,
}: {
  battle: CampaignBattleStorageModel
  rewards: EventRewardFormat
}) {
  const { t } = useTranslation("library")
  const number = useNumberFormat()
  const percent = useNumberFormat({ style: "percent" })
  const drop = battleDrop(battle)
  const display = drop ? rewards.reward(drop.id) : undefined
  if (!drop || !display) {
    return (
      <span className="text-muted-foreground">{t("campaigns.noDrop")}</span>
    )
  }
  const amount = drop.amount ? number.format(drop.amount.max) : undefined
  // Without an icon the count stays in the text ("15 Name").
  const amountInText = amount !== undefined && display.iconUrl === undefined
  return (
    <>
      {display.iconUrl === undefined ? null : (
        // A guaranteed drop's count sits on the icon, as the game shows inventory counts, so the
        // name lines up with the battles that only have a chance to drop.
        <span className="relative shrink-0">
          <EntityIcon alt="" size="icon-lg" src={display.iconUrl} />
          {amount === undefined ? null : (
            <span
              aria-hidden
              className="absolute -right-1.5 -bottom-1 rounded-sm border bg-background/90 px-0.5 text-2xs leading-none font-semibold tabular-nums"
              data-testid="battle-drop-amount"
            >
              ×{amount}
            </span>
          )}
        </span>
      )}
      <span className="min-w-0">
        {amountInText
          ? t("campaigns.dropAmount", { name: display.label, amount })
          : display.label}
        {amount !== undefined && !amountInText ? (
          <span className="sr-only">
            {t("campaigns.dropGuaranteed", { amount })}
          </span>
        ) : null}
      </span>
      {drop.chance === undefined ? null : (
        <Stat
          icon={chanceIcon()}
          label={
            amount === undefined
              ? t("campaigns.dropChance", {
                  percent: percent.format(drop.chance),
                })
              : t("campaigns.dropExtraChance", {
                  amount,
                  percent: percent.format(drop.chance),
                })
          }
        >
          {amount === undefined
            ? percent.format(drop.chance)
            : t("campaigns.dropExtraChanceShort", {
                percent: percent.format(drop.chance),
              })}
        </Stat>
      )}
    </>
  )
}

/**
 * A game icon and a number, named by `label`: its tooltip with a mouse, and read in place of the
 * number by a screen reader. A plain tooltip, not a `HintTrigger`: it sits inside the row's link,
 * whose tap opens the battle.
 */
function Stat({
  icon,
  label,
  children,
}: {
  icon: string
  label: string
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums">
          <EntityIcon alt="" size="icon" src={icon} />
          <span aria-hidden>{children}</span>
          <span className="sr-only">{label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
