import { useTranslation } from "react-i18next"

import type {
  QuestBattleEstimate,
  QuestTeamEstimate,
} from "../model/quest-estimates"
import { useObjectiveWording } from "../model/use-objective-wording"
import type { Objective } from "../model/use-objective-wording"
import { numberFormat } from "@/shared/lib"

/** The margin from which a clear reads "clears easily" instead of a percent. */
const EASY_MARGIN = 1

/** A margin of 100% or more is "clears easily": a bigger percent says nothing more (audit E1). */
const easy = (team: { clears: boolean; margin: number }) =>
  team.clears && team.margin >= EASY_MARGIN

const verdictKey = (team: QuestTeamEstimate) => {
  if (!team.clears) return "estimate.verdict.fails" as const
  if (team.marginal) return "estimate.verdict.close" as const
  return easy(team)
    ? ("estimate.verdict.easy" as const)
    : ("estimate.verdict.clears" as const)
}

/**
 * One battle's clear estimates (spec: quest-event-clear-estimates): the objective team against the
 * required power with its margin and points, the hard-rules team when it is shown with what it gives
 * up, and the shortfall with the cap gains when neither clears. Labelled an uncalibrated estimate.
 */
export function QuestEstimateBlock({
  estimate,
  objectives,
  nameOf,
}: {
  estimate: QuestBattleEstimate | null
  objectives: readonly Objective[]
  nameOf: (unitId: string) => string
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  const percent = numberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 0,
  })
  if (!estimate) return null
  const result = (team: QuestTeamEstimate) => t(verdictKey(team))
  return (
    <section
      aria-labelledby="quest-estimate-title"
      className="flex min-w-0 flex-col gap-1.5 rounded-xl border p-3 text-sm"
      data-testid="quest-estimate"
    >
      <h4 className="font-semibold" id="quest-estimate-title">
        {t("estimate.title")}{" "}
        <span className="font-normal text-muted-foreground">
          {t("estimate.labelUncalibrated")}
        </span>
      </h4>
      {estimate.kind === "unknown" ? (
        <p
          className="text-muted-foreground"
          data-testid="quest-estimate-unknown"
        >
          {t("estimate.unknown")}
        </p>
      ) : (
        <>
          <p className="tabular-nums" data-testid="quest-estimate-first">
            {t("estimate.first", {
              result: result(estimate.first),
              power: number.format(estimate.first.power),
              required: number.format(Math.round(estimate.required)),
            })}
            {estimate.first.clears && !easy(estimate.first)
              ? ` · ${t("estimate.margin", {
                  margin: percent.format(estimate.first.margin),
                })}`
              : null}
            {estimate.first.clears
              ? ` · ${t("estimate.points", {
                  points: number.format(estimate.first.points),
                })}`
              : null}
          </p>
          {estimate.second ? (
            <SecondEstimate
              firstPoints={estimate.first.points}
              nameOf={nameOf}
              objectives={objectives}
              second={estimate.second}
            />
          ) : null}
          {estimate.shortfall === null ? null : (
            <div
              className="flex flex-col gap-0.5"
              data-testid="quest-estimate-short"
            >
              <p className="font-medium text-destructive">
                {t("estimate.short", {
                  percent: percent.format(estimate.shortfall),
                })}
              </p>
              {estimate.capGains.length > 0 ? (
                <ul className="flex flex-col gap-0.5">
                  {estimate.capGains.map((gain) => (
                    <li data-testid="quest-estimate-cap-gain" key={gain.unitId}>
                      {t("estimate.capGain", {
                        name: nameOf(gain.unitId),
                        gain: number.format(gain.gain),
                      })}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}
        </>
      )}
    </section>
  )
}

/** The hard-rules team: its clear and points instead of the objective team's, and what it gives up. */
function SecondEstimate({
  second,
  firstPoints,
  objectives,
  nameOf,
}: {
  second: QuestTeamEstimate & {
    givenUp: readonly { index: number; breakers: readonly string[] }[]
  }
  firstPoints: number
  objectives: readonly Objective[]
  nameOf: (unitId: string) => string
}) {
  const { t, i18n } = useTranslation("quest")
  const word = useObjectiveWording()
  const number = numberFormat(i18n.language)
  const percent = numberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 0,
  })
  return (
    <div className="flex flex-col gap-0.5" data-testid="quest-estimate-second">
      <p className="tabular-nums">
        {second.clears
          ? t(
              easy(second)
                ? "estimate.secondClearsEasily"
                : "estimate.secondClears",
              {
                points: number.format(second.points),
                instead: number.format(firstPoints),
                margin: percent.format(second.margin),
              }
            )
          : t("estimate.secondFails", {
              power: number.format(second.power),
            })}
      </p>
      {second.givenUp.map((given) => {
        const objective = objectives[given.index]
        if (!objective) return null
        return (
          <p
            className="text-muted-foreground"
            data-testid="quest-estimate-given-up"
            key={given.index}
          >
            {given.breakers.length > 0
              ? t("estimate.givenUp", {
                  units: given.breakers.map(nameOf).join(", "),
                  objective: word(objective),
                })
              : t("estimate.givenUpNoUnit", {
                  objective: word(objective),
                })}
          </p>
        )
      })}
    </div>
  )
}
