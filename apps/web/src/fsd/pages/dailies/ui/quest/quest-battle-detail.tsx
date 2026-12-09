import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  battleGlyphIcon,
  chanceIcon,
  deploySlotsIcon,
  powerIcon,
  questEventPointsIcon,
  rarityIcon,
} from "@workspace/game-catalog"
import type { UpgradeStorageModel } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"

import {
  battleMax,
  isBoardPickup,
  ObjectiveChips,
} from "@/features/quest-event"
import type {
  QuestBattle,
  QuestScoring,
  QuestObjectiveBadge,
  QuestTierCap,
} from "@/features/quest-event"
import type { NpcRecord } from "@/entities/npc"
import {
  BattleNode,
  EntityIcon,
  HowToRead,
  ProgressionSummary,
  UpgradeIcon,
} from "@/shared/ui"
import {
  BattleBoardPicture,
  buildEnemyTile,
  EnemyList,
} from "@/widgets/battle-preview"
import type { EnemyNpcs } from "@/widgets/battle-preview"
import { numberFormat } from "@/shared/lib"

import type { QuestDropNeed } from "../../model/quest-drop-need"

/**
 * One quest battle in full (spec: quest-event-battle-detail), in the order a player reads it (Quest
 * audit D1, S2): the title with the battle's node frame (left to the phone dialog's own title when
 * `showTitle` is false), the lineup rules (slots, the tier's rarity cap in words, Lightning Victory
 * turns, enemy power, maximum points), then the score inputs and the suggested team the page passes
 * in, the objective chips, the board (always shown, full width), the enemies apart
 * from the board pickups, and the drop with its rate and goal need.
 */
export function QuestBattleDetail({
  battle,
  heroName,
  cap,
  npcs,
  retryNpcs,
  upgrade,
  need,
  isMobile,
  entry,
  team,
  badges,
  scoring,
  enemyPower,
  showTitle = true,
}: {
  battle: QuestBattle
  heroName: string
  cap: QuestTierCap
  npcs: EnemyNpcs
  retryNpcs: (() => void) | undefined
  upgrade: UpgradeStorageModel | undefined
  need: QuestDropNeed
  isMobile: boolean
  /** The score inputs, right under the battle's facts; null when the page shows none. */
  entry: ReactNode
  /** The suggested team and its estimate, under the inputs. */
  team: ReactNode
  badges: readonly QuestObjectiveBadge[] | undefined
  scoring: QuestScoring
  /** The enemies' summed power, computed from their ladder rows; null when unknown. */
  enemyPower: number | null
  showTitle?: boolean
}) {
  const { t, i18n } = useTranslation(["quest", "progression", "upgrades"])
  const number = numberFormat(i18n.language)
  const percent = numberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 0,
  })
  const npcOf = (id: string): NpcRecord | undefined =>
    typeof npcs === "string" ? undefined : npcs.get(id)
  const pickups = battle.enemies.filter((enemy) =>
    isBoardPickup(enemy.id, npcOf(enemy.id))
  )
  const enemies = battle.enemies.filter(
    (enemy) => !isBoardPickup(enemy.id, npcOf(enemy.id))
  )
  const enemyCount = enemies.reduce((sum, enemy) => sum + enemy.count, 0)
  const tiles = (list: typeof battle.enemies, prefix: string) =>
    list.map((enemy, index) =>
      buildEnemyTile(enemy, `${prefix}-${index}`, npcs)
    )
  const tierName = t(`progression:rarities.${battle.tier}`)
  const power = battle.power ?? enemyPower
  // The cap's ability and item levels after its rarity, stars and rank icons (audit D3).
  const capDetails = [
    t("quest:detail.capAbility", { level: cap.abilityLevel }),
    ...(cap.itemLevel === null
      ? []
      : [t("quest:detail.capItem", { level: cap.itemLevel })]),
  ]
  const dropName = t(`upgrades:${battle.loot.upgradeId}`, {
    defaultValue: upgrade?.label ?? battle.loot.upgradeId,
  })
  const odds =
    battle.loot.chanceDenominator > 0
      ? battle.loot.chanceNumerator / battle.loot.chanceDenominator
      : 0

  // Always shown at the column's width, above the enemies (audit D4).
  const board = (
    <div className="w-full" data-testid="battle-map">
      <BattleBoardPicture
        alt={t("quest:detail.boardAlt", { number: battle.number })}
        boardId={battle.boardId}
        enemyLineup={battle.enemyLineup}
        isMobile={isMobile}
        spawnPointsSet={battle.spawnPointsSet}
      />
    </div>
  )
  const enemyList = (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-2" data-testid="quest-battle-enemies">
        <h4 className="text-sm font-semibold">
          {t("quest:detail.enemies")}{" "}
          <span
            className="font-normal text-muted-foreground"
            data-testid="quest-battle-enemy-count"
          >
            {t("quest:detail.enemyCount", {
              count: enemyCount,
              formatted: number.format(enemyCount),
            })}
          </span>
        </h4>
        <EnemyList isMobile={isMobile} tiles={tiles(enemies, "enemy")} />
      </div>
      {pickups.length > 0 ? (
        <div className="flex flex-col gap-2" data-testid="quest-battle-pickups">
          <h4 className="text-sm font-semibold">{t("quest:detail.pickups")}</h4>
          <EnemyList
            isMobile={isMobile}
            tiles={tiles(pickups, "pickup").map((tile) => ({
              ...tile,
              row: undefined,
              level: "resolved" as const,
            }))}
          />
        </div>
      ) : null}
    </div>
  )

  return (
    <article
      aria-label={
        showTitle
          ? undefined
          : t("quest:detail.title", { number: battle.number, tier: tierName })
      }
      aria-labelledby={showTitle ? "quest-battle-detail-title" : undefined}
      className="flex min-w-0 flex-col gap-4"
      data-battle={battle.number}
      data-testid="quest-battle-detail"
    >
      <header className="flex flex-col gap-2">
        {showTitle ? (
          <div className="flex items-center gap-2">
            <BattleNode
              className="size-portrait-sm"
              kind="standard"
              label={String(battle.number)}
            />
            <h3
              className="text-lg font-semibold"
              id="quest-battle-detail-title"
            >
              {t("quest:detail.title", {
                number: battle.number,
                tier: tierName,
              })}
            </h3>
          </div>
        ) : null}
        <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
          <IconLine icon={deploySlotsIcon()} testId="quest-battle-slots-line">
            {t("quest:detail.slots", {
              count: battle.deploySlots,
              hero: heroName,
            })}
          </IconLine>
          <IconLine icon={rarityIcon(battle.tier)} testId="quest-battle-cap">
            {t("quest:detail.capLabel", { rarity: tierName })}{" "}
            <ProgressionSummary
              details={capDetails}
              progression={cap.progression}
              rank={cap.rank}
            />
          </IconLine>
          <IconLine icon={battleGlyphIcon("lightningVictory")}>
            {t("quest:detail.lightning", {
              count: battle.lightningVictoryTurns,
            })}
          </IconLine>
          <IconLine icon={powerIcon()} testId="quest-battle-power">
            {power === null
              ? t("quest:detail.powerUnknown")
              : t("quest:detail.power", { power: number.format(power) })}
          </IconLine>
          <IconLine icon={questEventPointsIcon()} testId="quest-battle-max">
            {t("quest:detail.maxPoints", {
              points: number.format(battleMax(battle, scoring)),
            })}
          </IconLine>
        </ul>
      </header>
      {entry}
      {team}
      <ObjectiveChips
        badges={badges}
        heroName={heroName}
        objectives={battle.objectives}
      />
      {retryNpcs ? (
        <div
          className="flex flex-wrap items-center gap-2"
          data-testid="quest-npcs-error"
        >
          <p className="text-sm text-destructive">
            {t("quest:detail.npcsError")}
          </p>
          <Button onClick={retryNpcs} size="sm" variant="outline">
            {t("quest:status.retry")}
          </Button>
        </div>
      ) : null}
      {board}
      {enemyList}
      <section
        className="flex flex-col gap-2 rounded-xl border p-3"
        data-testid="quest-battle-drop"
      >
        <h4 className="text-sm font-semibold">{t("quest:detail.drop")}</h4>
        <div className="flex items-center gap-3">
          <UpgradeIcon
            size="icon-2xl"
            id={battle.loot.upgradeId}
            rarity={upgrade?.rarity}
          />
          <div className="min-w-0">
            <p className="truncate font-medium">{dropName}</p>
            <p
              className="inline-flex items-center gap-1 text-sm text-muted-foreground tabular-nums"
              data-testid="quest-battle-odds"
            >
              <EntityIcon size="icon" alt="" src={chanceIcon()} />
              {t("quest:detail.odds", { percent: percent.format(odds) })}
            </p>
          </div>
        </div>
        <DropNeed need={need} />
        <HowToRead
          summary={t("quest:detail.jarSummary")}
          data-testid="quest-battle-jar"
        >
          {t("quest:detail.jar")}
        </HowToRead>
      </section>
    </article>
  )
}

/** A header fact with a leading game icon (a URL) or a glyph element. */
function IconLine({
  icon,
  testId,
  children,
}: {
  icon: string | ReactNode
  testId?: string
  children: ReactNode
}) {
  return (
    <li className="flex items-start gap-2" data-testid={testId}>
      <span className="flex size-5 shrink-0 items-center justify-center">
        {typeof icon === "string" ? (
          <EntityIcon
            size="icon"
            alt=""
            className="object-contain"
            src={icon}
          />
        ) : (
          icon
        )}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  )
}

function DropNeed({ need }: { need: QuestDropNeed }) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  if (need.status === "loading") return null
  if (need.status === "error") {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="quest-drop-need-error"
      >
        {t("detail.needError")}
      </p>
    )
  }
  if (need.status === "none") {
    return (
      <p className="text-sm" data-testid="quest-drop-need">
        {t("detail.noGoal")}
      </p>
    )
  }
  return (
    <div
      className="flex flex-col gap-0.5 text-sm"
      data-testid="quest-drop-need"
    >
      <p className="font-medium tabular-nums">
        {t("detail.have", {
          have: number.format(need.have),
          need: number.format(need.need),
        })}
      </p>
      {need.units.length > 0 ? (
        <p className="text-muted-foreground">
          {t("detail.neededBy")}: {need.units.join(", ")}
        </p>
      ) : null}
    </div>
  )
}
