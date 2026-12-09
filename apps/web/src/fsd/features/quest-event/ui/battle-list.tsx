import { useTranslation } from "react-i18next"
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react"
import {
  chanceIcon,
  deploySlotsIcon,
  heroStarIcon,
  rarityIcon,
} from "@workspace/game-catalog"
import type { UpgradeStorageModel } from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { NpcPortrait } from "@/entities/npc"
import type { NpcRecord } from "@/entities/npc"
import { BattleNode, EntityIcon, IconStat, UpgradeIcon } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import { battlesByTier, isBoardPickup } from "../model/quest-battles"
import type { QuestBattle } from "../model/quest-battles"
import type { QuestVerdict } from "../model/quest-estimates"
import type { QuestScore } from "../model/quest-score"
import { ObjectiveChips } from "./objective-chips"

/** The enemy types a row shows before "+N"; the battle's detail lists them all. */
const ENEMIES_SHOWN = 3

/**
 * The quest's battles under their tier, Common first, laid out like the Library's campaign rows: the
 * number in the game's node frame, the drop with its rate, the objectives as icon chips, the enemies
 * (×N), then fixed columns for the deploy slots and the verdict with points, so they line up from
 * row to row. Tier headings show the tier's points and how many battles can still gain points. On
 * mobile each tier is a disclosure (the first tier that is not perfect open by default, kept by the
 * caller in `openTiers`).
 */
export function BattleList({
  battles,
  score,
  selected,
  onSelect,
  upgradesById,
  npcs,
  isMobile,
  openTiers,
  onToggleTier,
  verdicts,
}: {
  battles: readonly QuestBattle[]
  score: QuestScore | null
  selected: number | null
  onSelect: (battle: number) => void
  upgradesById: ReadonlyMap<string, UpgradeStorageModel> | undefined
  /** Enemy names and kinds for the row portraits; undefined while loading or failed. */
  npcs: ReadonlyMap<string, NpcRecord> | undefined
  isMobile: boolean
  openTiers: ReadonlySet<Rarity>
  onToggleTier: (tier: Rarity) => void
  /** Each battle's clear verdict; absent when no estimate can be made. */
  verdicts?: ReadonlyMap<number, QuestVerdict>
}) {
  const { t, i18n } = useTranslation(["quest", "progression", "upgrades"])
  const number = numberFormat(i18n.language)
  const percent = numberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 0,
  })
  const scoreOf = (battle: number) =>
    score?.battles.find((entry) => entry.number === battle)
  return (
    <div
      className="flex min-w-0 flex-col gap-3"
      data-testid="quest-battle-list"
    >
      <p
        className="text-sm text-muted-foreground"
        data-testid="quest-battle-hint"
      >
        {t("quest:battles.hint")}
      </p>
      {battlesByTier(battles).map((group) => {
        const tierScore = score?.tiers.find((tier) => tier.tier === group.tier)
        const toImprove = score
          ? group.battles.filter((battle) => {
              const entry = scoreOf(battle.number)
              return entry !== undefined && entry.points < entry.max
            }).length
          : null
        const tierName = t(`progression:rarities.${group.tier}`)
        const open = !isMobile || openTiers.has(group.tier)
        const headingId = `quest-tier-${group.tier}`
        const heading = (
          <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold">
              <EntityIcon
                size="icon"
                alt=""
                className="shrink-0"
                src={rarityIcon(group.tier)}
              />
              {tierName}
            </span>
            {tierScore ? (
              <span
                className="text-sm text-muted-foreground tabular-nums"
                data-testid="quest-tier-points"
              >
                {toImprove === 0 ? (
                  <span className="inline-flex items-center gap-1 text-foreground">
                    <EntityIcon alt="" size="icon" src={heroStarIcon()} />
                    {t("quest:battles.tierPerfect")}
                    {" · "}
                  </span>
                ) : toImprove === null ? null : (
                  <span data-testid="quest-tier-to-improve">
                    {t("quest:battles.toImprove", {
                      count: toImprove,
                      formatted: number.format(toImprove),
                    })}
                    {" · "}
                  </span>
                )}
                {t("quest:battles.tierPoints", {
                  points: number.format(tierScore.points),
                  max: number.format(tierScore.max),
                })}
              </span>
            ) : null}
          </span>
        )
        return (
          <section
            aria-labelledby={headingId}
            className="flex min-w-0 flex-col gap-2"
            data-testid="quest-tier"
            data-tier={group.tier}
            key={group.tier}
          >
            <h3 id={headingId}>
              {isMobile ? (
                <Pressable
                  aria-controls={`${headingId}-battles`}
                  aria-expanded={open}
                  className="flex min-h-11 w-full items-center gap-2 rounded-xl border px-3 text-left"
                  data-testid="quest-tier-toggle"
                  onClick={() => onToggleTier(group.tier)}
                >
                  {heading}
                  <ChevronDownIcon
                    aria-hidden
                    className={cn(
                      "size-icon-sm shrink-0 transition-transform",
                      open && "rotate-180"
                    )}
                  />
                </Pressable>
              ) : (
                <span className="flex">{heading}</span>
              )}
            </h3>
            <ul
              className="flex min-w-0 flex-col gap-1.5"
              hidden={!open}
              id={`${headingId}-battles`}
            >
              {open
                ? group.battles.map((battle) => (
                    <li key={battle.number}>
                      <BattleRow
                        battle={battle}
                        battleScore={scoreOf(battle.number)}
                        isMobile={isMobile}
                        npcs={npcs}
                        number={number}
                        onSelect={onSelect}
                        percent={percent}
                        selected={selected === battle.number}
                        upgrade={upgradesById?.get(battle.loot.upgradeId)}
                        verdict={verdicts?.get(battle.number)}
                      />
                    </li>
                  ))
                : null}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function BattleRow({
  battle,
  battleScore,
  selected,
  onSelect,
  upgrade,
  npcs,
  isMobile,
  verdict,
  number,
  percent,
}: {
  battle: QuestBattle
  battleScore: { points: number; max: number } | undefined
  selected: boolean
  onSelect: (battle: number) => void
  upgrade: UpgradeStorageModel | undefined
  npcs: ReadonlyMap<string, NpcRecord> | undefined
  isMobile: boolean
  verdict: QuestVerdict | undefined
  number: Intl.NumberFormat
  percent: Intl.NumberFormat
}) {
  const { t } = useTranslation(["quest", "upgrades"])
  const perfect = !!battleScore && battleScore.points === battleScore.max
  const dropName = t(`upgrades:${battle.loot.upgradeId}`, {
    defaultValue: upgrade?.label ?? battle.loot.upgradeId,
  })
  const odds =
    battle.loot.chanceDenominator > 0
      ? battle.loot.chanceNumerator / battle.loot.chanceDenominator
      : 0
  const enemies = battle.enemies.filter(
    (enemy) => !isBoardPickup(enemy.id, npcs?.get(enemy.id))
  )
  const shown = enemies.slice(0, ENEMIES_SHOWN)
  const hidden = enemies
    .slice(ENEMIES_SHOWN)
    .reduce((sum, enemy) => sum + enemy.count, 0)
  return (
    <Pressable
      aria-current={selected ? "true" : undefined}
      aria-label={t("quest:battles.show", { number: battle.number })}
      className={cn(
        "flex w-full min-w-0 items-center gap-2 rounded-xl border p-2 text-left",
        selected && "border-primary bg-muted"
      )}
      data-battle={battle.number}
      data-testid="quest-battle-row"
      onClick={() => onSelect(battle.number)}
    >
      <BattleNode
        className={isMobile ? "size-portrait-sm" : undefined}
        kind="standard"
        label={String(battle.number)}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex shrink-0 items-center gap-1">
            <UpgradeIcon id={battle.loot.upgradeId} rarity={upgrade?.rarity} />
            <IconStat
              data-testid="quest-battle-row-odds"
              icon={chanceIcon()}
              label={t("quest:battles.dropOdds", {
                name: dropName,
                percent: percent.format(odds),
              })}
            >
              {percent.format(odds)}
            </IconStat>
          </span>
          <ObjectiveChips compact objectives={battle.objectives} />
        </span>
        <ul
          aria-label={t("quest:battles.enemies", {
            count: enemies.reduce((sum, enemy) => sum + enemy.count, 0),
          })}
          className="flex min-w-0 items-center gap-1.5"
          data-testid="quest-battle-row-enemies"
        >
          {shown.map((enemy, index) => {
            const name = npcs?.get(enemy.id)?.name ?? enemy.id
            return (
              <li
                className="inline-flex items-center gap-0.5"
                key={`${enemy.id}-${index}`}
              >
                <NpcPortrait
                  characterId={npcs?.get(enemy.id)?.characterId}
                  name={name}
                  size="icon"
                  variationId={enemy.id}
                />
                <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                  ×{number.format(enemy.count)}
                </span>
              </li>
            )
          })}
          {hidden > 0 ? (
            <li className="text-xs font-semibold text-muted-foreground tabular-nums">
              {t("quest:battles.moreEnemies", {
                count: hidden,
                formatted: number.format(hidden),
              })}
            </li>
          ) : null}
        </ul>
      </span>
      <span className="flex w-8 shrink-0 justify-end">
        <IconStat
          data-testid="quest-battle-slots"
          icon={deploySlotsIcon()}
          label={t("quest:battles.slots", { count: battle.deploySlots })}
        >
          {number.format(battle.deploySlots)}
        </IconStat>
      </span>
      <span className="flex w-16 shrink-0 flex-col items-end gap-0.5">
        <VerdictBadge verdict={verdict} />
        {battleScore ? (
          <span
            className="flex items-center gap-1 text-xs tabular-nums"
            data-testid="quest-battle-points"
          >
            {perfect ? (
              <>
                <EntityIcon size="icon" alt="" src={heroStarIcon()} />
                <span className="sr-only">{t("quest:battles.perfect")}</span>
              </>
            ) : null}
            {t("quest:battles.points", {
              points: number.format(battleScore.points),
              max: number.format(battleScore.max),
            })}
          </span>
        ) : null}
      </span>
      <ChevronRightIcon
        aria-hidden
        className="size-icon-sm shrink-0 self-center text-muted-foreground"
      />
    </Pressable>
  )
}

const VERDICT_STYLES: Record<QuestVerdict, string> = {
  clears: "bg-success text-success-foreground",
  close: "bg-warning text-warning-foreground",
  fails: "bg-destructive/15 text-destructive",
  unknown: "bg-muted text-muted-foreground",
  pending: "text-muted-foreground",
}

function VerdictBadge({ verdict }: { verdict: QuestVerdict | undefined }) {
  const { t } = useTranslation("quest")
  if (!verdict) return null
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-1.5 text-xs font-medium",
        VERDICT_STYLES[verdict]
      )}
      data-testid="quest-battle-verdict"
      data-verdict={verdict}
    >
      {verdict === "pending" ? (
        <>
          <span aria-hidden>–</span>
          <span className="sr-only">{t("estimate.verdict.pending")}</span>
        </>
      ) : (
        t(`estimate.verdict.${verdict}`)
      )}
    </span>
  )
}
