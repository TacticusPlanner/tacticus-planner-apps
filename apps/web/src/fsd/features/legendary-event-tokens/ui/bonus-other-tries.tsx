import { useTranslation } from "react-i18next"
import { legendaryEventResourceIcon } from "@workspace/game-catalog"

import { formatChance } from "../lib/bonus-attempts"
import type { BonusAttempt } from "../lib/bonus-attempts"
import { BattleInfoButton } from "./battle-info"
import { numberFormat } from "@/shared/lib"
import { EntityIcon } from "@/shared/ui"

/** The bonus attempts after the one the Next token card shows: battle, team with its rough
 *  chance, and points (spec: bonus attempts when the plan runs out). */
export function OtherTries({
  attempts,
}: {
  attempts: readonly BonusAttempt[]
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  if (attempts.length === 0) return null
  return (
    <section
      aria-labelledby="next-token-bonus-more-title"
      className="flex min-w-0 flex-col gap-1 border-t pt-3"
      data-testid="next-token-bonus-more"
    >
      <h3
        className="text-base font-semibold pointer-fine:text-sm"
        id="next-token-bonus-more-title"
      >
        {t("tokenPlan.nextToken.bonus.more")}
      </h3>
      <ul className="flex flex-col gap-1.5">
        {attempts.map((attempt) => (
          <li
            className="flex min-w-0 items-center justify-between gap-3 text-sm"
            data-battle={attempt.battleIndex}
            data-lane={attempt.laneId}
            data-testid="next-token-bonus-row"
            key={`${attempt.laneId}:${attempt.battleIndex}`}
          >
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">
                <BattleInfoButton
                  battleIndex={attempt.battleIndex}
                  laneId={attempt.laneId}
                >
                  {t("tokenPlan.closeGap.where", {
                    lane: t(`lanes.${attempt.laneId}`),
                    battle: attempt.battleIndex + 1,
                  })}
                </BattleInfoButton>
              </span>
              <span className="text-xs text-muted-foreground">
                {attempt.chance === null
                  ? attempt.teamName
                  : t("tokenPlan.nextToken.bonus.rowDetails", {
                      team: attempt.teamName,
                      chance: formatChance(i18n.language, attempt.chance),
                    })}
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums">
              <EntityIcon
                alt={t("tokenPlan.forecast.summary.points")}
                className="shrink-0"
                size="icon"
                src={legendaryEventResourceIcon("points")}
              />
              {t("tokenPlan.closeGap.gain", {
                points: number.format(attempt.points),
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
