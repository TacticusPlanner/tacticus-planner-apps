import { useTranslation } from "react-i18next"
import { medalIcon, rarityIcon } from "@workspace/game-catalog"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { Pressable } from "@workspace/ui/components/pressable"

import { EntityIcon, ObjectiveIcon } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import type { QuestBattle } from "../model/quest-battles"
import { objectiveIcon } from "../model/quest-objectives"
import { EMPTY_BATTLE_ENTRY, MAX_MEDALS, battleMax } from "../model/quest-score"
import type {
  QuestBattleEntry,
  QuestScore,
  QuestScoring,
} from "../model/quest-score"
import type { QuestProgressActions } from "../model/use-quest-progress"
import { useObjectiveWording } from "../model/use-objective-wording"

const MEDAL_VALUES = Array.from({ length: MAX_MEDALS + 1 }, (_, value) => value)

type ScoreActions = Pick<
  QuestProgressActions,
  "setMedals" | "setLightning" | "setObjective"
>

/**
 * The tracking section's score table (Quest rework, item 6): one compact row per battle with its
 * medals (0 to 3), Lightning Victory points (0 to the served maximum) and a tick per bonus objective,
 * and the points it scores. With 0 medals the battle is not won, so its Lightning Victory and ticks
 * are disabled (and kept). `actions` null renders it read-only. The battle number opens the battle.
 */
export function QuestScoreTable({
  battles,
  entries,
  score,
  scoring,
  actions,
  onSelect,
}: {
  battles: readonly QuestBattle[]
  entries: Readonly<Record<number, QuestBattleEntry | undefined>>
  score: QuestScore
  scoring: QuestScoring
  actions: ScoreActions | null
  onSelect: (battle: number) => void
}) {
  const { t, i18n } = useTranslation(["quest", "progression"])
  const word = useObjectiveWording()
  const number = numberFormat(i18n.language)
  const maxLightning = scoring.maxPointsForLightningVictory
  const readOnly = actions === null
  return (
    <section
      aria-labelledby="quest-scores-title"
      className="flex min-w-0 flex-col gap-2"
      data-testid="quest-score-table"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h4 className="text-sm font-semibold" id="quest-scores-title">
          {t("quest:tracking.scores")}
        </h4>
        <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <EntityIcon size="icon-sm" alt="" src={medalIcon()} />
          {t("quest:tracking.legend", { max: number.format(maxLightning) })}
        </p>
      </div>
      <ul className="flex flex-col divide-y rounded-xl border">
        {battles.map((battle) => {
          const entry = entries[battle.number] ?? EMPTY_BATTLE_ENTRY
          const won = entry.medals > 0
          const points = score.battles.find(
            (row) => row.number === battle.number
          )?.points
          const idBase = `quest-score-${battle.number}`
          return (
            <li
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-2 py-1.5"
              data-battle={battle.number}
              data-testid="quest-score-row"
              key={battle.number}
            >
              <Pressable
                className="inline-flex min-h-9 w-12 shrink-0 items-center gap-1 rounded-sm text-sm font-medium tabular-nums hover:underline"
                onClick={() => onSelect(battle.number)}
              >
                <EntityIcon
                  size="icon-sm"
                  alt=""
                  src={rarityIcon(battle.tier)}
                />
                <span className="sr-only">
                  {t(`progression:rarities.${battle.tier}`)}{" "}
                </span>
                <span aria-hidden>{battle.number}</span>
                <span className="sr-only">
                  {t("quest:battles.battle", { number: battle.number })}
                </span>
              </Pressable>
              <ToggleGroup
                aria-label={t("quest:tracking.medalsLabel", {
                  number: battle.number,
                })}
                disabled={readOnly}
                onValueChange={(value) => {
                  if (value !== "")
                    actions?.setMedals(battle.number, Number(value))
                }}
                size="sm"
                type="single"
                value={String(entry.medals)}
                variant="outline"
              >
                {MEDAL_VALUES.map((value) => (
                  <ToggleGroupItem
                    aria-label={t("quest:entry.medalsValue", { count: value })}
                    className="min-w-9 pointer-coarse:min-h-10 pointer-coarse:min-w-10"
                    key={value}
                    value={String(value)}
                  >
                    {value}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <Input
                aria-label={t("quest:tracking.lightningLabel", {
                  number: battle.number,
                })}
                className="h-9 w-20 tabular-nums"
                disabled={readOnly || !won}
                inputMode="numeric"
                max={maxLightning}
                min={0}
                onChange={(event) => {
                  const value = Number(event.target.value)
                  actions?.setLightning(
                    battle.number,
                    Number.isFinite(value)
                      ? Math.min(Math.max(Math.round(value), 0), maxLightning)
                      : 0
                  )
                }}
                step={10}
                type="number"
                value={entry.lightning}
              />
              {battle.objectives.length > 0 ? (
                <ul className="flex flex-wrap items-center gap-2">
                  {battle.objectives.map((objective, index) => {
                    const id = `${idBase}-objective-${index}`
                    return (
                      <li className="flex items-center gap-1" key={id}>
                        <Checkbox
                          aria-label={t("quest:tracking.objectiveLabel", {
                            objective: word(objective),
                            score: number.format(objective.score),
                            number: battle.number,
                          })}
                          checked={entry.objectives[index] === true}
                          disabled={readOnly || !won}
                          id={id}
                          onCheckedChange={(checked) =>
                            actions?.setObjective(
                              battle.number,
                              index,
                              checked === true
                            )
                          }
                        />
                        <label
                          className="inline-flex items-center gap-0.5 text-xs text-muted-foreground tabular-nums"
                          htmlFor={id}
                        >
                          <ObjectiveIcon icon={objectiveIcon(objective)} />
                          {`+${number.format(objective.score)}`}
                        </label>
                      </li>
                    )
                  })}
                </ul>
              ) : null}
              <span
                className="ml-auto text-xs text-muted-foreground tabular-nums"
                data-testid="quest-score-points"
              >
                {t("quest:battles.points", {
                  points: number.format(points ?? 0),
                  max: number.format(battleMax(battle, scoring)),
                })}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
