import { useTranslation } from "react-i18next"
import { powerIcon } from "@workspace/game-catalog"

import { EntityIcon } from "@/shared/ui"

import { EnemyList } from "@/widgets/battle-preview"
import { numberFormat } from "@/shared/lib"

import type { BattlePreviewViewModel } from "../../../model/legendary-event/battles/battles.view-model"

/** The selected battle's header: number, enemy power and total enemy count, formatted for the UI
 *  language. */
export function BattleHeader({
  battle,
  killPoints,
}: {
  battle: BattlePreviewViewModel
  /** The lane's kill points per battle (moved here from the lane header, feedback Dec 9). */
  killPoints?: number
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  return (
    <div
      className="flex flex-wrap items-baseline gap-x-4 gap-y-1"
      data-testid="battle-header"
    >
      {/* The dialog's title already names the battle: the line starts with Enemy power, the
          number stays for screen readers (LE audit 3, D4). */}
      <h3 className="sr-only" data-testid="battle-title">
        {t("battles.battleTitle", { number: battle.number })}
      </h3>
      <p className="inline-flex items-center gap-1 self-center text-sm text-muted-foreground">
        <EntityIcon size="icon" alt="" src={powerIcon()} />
        {t("battles.enemyPower")}{" "}
        <span
          className="font-medium text-foreground tabular-nums"
          data-testid="battle-power"
        >
          {number.format(battle.power)}
        </span>
      </p>
      <p
        className="text-sm text-muted-foreground tabular-nums"
        data-testid="battle-enemy-total"
      >
        {t("battles.enemyCount", {
          count: battle.enemyCount,
          formatted: number.format(battle.enemyCount),
        })}
      </p>
      {killPoints === undefined ? null : (
        <p
          className="text-sm text-muted-foreground tabular-nums"
          data-testid="battle-kill-points"
        >
          {t("battles.killPoints", { points: number.format(killPoints) })}
        </p>
      )}
    </div>
  )
}

/** The battle's waves in round order, each with its round, power and enemy tiles. */
export function BattleWaves({
  battle,
  isMobile,
}: {
  battle: BattlePreviewViewModel
  isMobile: boolean
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  return (
    <ol className="flex min-w-0 flex-col gap-3" data-testid="battle-waves">
      {battle.waves.map((wave) => (
        <li
          // Waves are plain rows split by a rule, so the enemy cards are the only cards (audit X6).
          className="flex min-w-0 flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0"
          data-testid="battle-wave"
          key={wave.number}
        >
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-semibold">
              {t("battles.wave", { number: wave.number })}
            </span>
            <span className="text-muted-foreground">
              {t("battles.round", { round: wave.round })}
            </span>
            <span className="inline-flex items-center gap-1 self-center text-muted-foreground">
              <EntityIcon size="icon" alt="" src={powerIcon()} />
              {t("battles.wavePower", { power: number.format(wave.power) })}
            </span>
          </p>
          {wave.enemies.length === 0 ? (
            <p
              className="text-sm text-muted-foreground"
              data-testid="battle-wave-empty"
            >
              {t("battles.noEnemies")}
            </p>
          ) : (
            <EnemyList isMobile={isMobile} tiles={wave.enemies} />
          )}
        </li>
      ))}
    </ol>
  )
}
