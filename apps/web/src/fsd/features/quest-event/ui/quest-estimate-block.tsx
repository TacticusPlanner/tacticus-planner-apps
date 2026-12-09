import { useTranslation } from "react-i18next"
import { powerIcon, questEventPointsIcon } from "@workspace/game-catalog"

import { EntityIcon, InfoPopover } from "@/shared/ui"
import { numberFormat } from "@/shared/lib"

import { clearsEasily, estimateVerdict } from "../model/quest-estimates"
import type {
  QuestBattleEstimate,
  QuestTeamEstimate,
} from "../model/quest-estimates"
import { useObjectiveWording } from "../model/use-objective-wording"
import type { Objective } from "../model/use-objective-wording"
import { QuestVerdictPill } from "./quest-verdict-pill"

/**
 * One battle's clear estimate, folded under the suggested team (spec: quest-event-clear-estimates;
 * feedback round 3, option C): one line with the team's power against the power needed, the verdict
 * and the points, and an "i" with the rest: the margin or shortfall, what the team without
 * objectives gives up, and the cap gains. The team without objectives keeps its own line when it is
 * shown. Labelled an uncalibrated estimate in the "i".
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
  if (!estimate) return null
  if (estimate.kind === "unknown") {
    return (
      <p className="text-sm text-muted-foreground" data-testid="quest-estimate">
        <span data-testid="quest-estimate-unknown">
          {t("estimate.unknown")}
        </span>
      </p>
    )
  }
  const { first, second } = estimate
  return (
    <div
      className="flex min-w-0 flex-col gap-1 text-sm"
      data-testid="quest-estimate"
    >
      <p
        className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums"
        data-testid="quest-estimate-first"
      >
        <span
          aria-label={t("estimate.powerLabel", {
            power: number.format(first.power),
            required: number.format(Math.round(estimate.required)),
          })}
          className="inline-flex items-center gap-1"
          role="img"
        >
          <EntityIcon size="icon" alt="" src={powerIcon()} />
          <span aria-hidden>{number.format(first.power)}</span>
          <span aria-hidden className="text-muted-foreground">
            / {number.format(Math.round(estimate.required))}
          </span>
        </span>
        <QuestVerdictPill
          testId="quest-estimate-verdict"
          verdict={estimateVerdict(first)}
        />
        {first.clears ? <Points points={first.points} /> : null}
        <InfoPopover
          data-testid="quest-estimate-info"
          label={t("estimate.title")}
        >
          <EstimateDetails
            estimate={estimate}
            nameOf={nameOf}
            objectives={objectives}
          />
        </InfoPopover>
      </p>
      {second ? (
        <p
          className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums"
          data-testid="quest-estimate-second"
        >
          <span className="text-muted-foreground">
            {t("estimate.withoutObjectives")}
          </span>
          <QuestVerdictPill
            testId="quest-estimate-second-verdict"
            verdict={estimateVerdict(second)}
          />
          {second.clears ? <Points points={second.points} /> : null}
        </p>
      ) : null}
    </div>
  )
}

function Points({ points }: { points: number }) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  const text = t("estimate.points", { points: number.format(points) })
  return (
    <span
      aria-label={text}
      className="inline-flex items-center gap-1"
      role="img"
    >
      <EntityIcon size="icon" alt="" src={questEventPointsIcon()} />
      <span aria-hidden>{number.format(points)}</span>
    </span>
  )
}

/** The "i": the full sentences behind the line, then the rough-estimate note. */
function EstimateDetails({
  estimate,
  objectives,
  nameOf,
}: {
  estimate: Extract<QuestBattleEstimate, { kind: "ready" }>
  objectives: readonly Objective[]
  nameOf: (unitId: string) => string
}) {
  const { t, i18n } = useTranslation("quest")
  const number = numberFormat(i18n.language)
  const percent = numberFormat(i18n.language, {
    style: "percent",
    maximumFractionDigits: 0,
  })
  const { first } = estimate
  return (
    <div className="flex flex-col gap-1.5" data-testid="quest-estimate-details">
      <p className="tabular-nums">
        {t("estimate.first", {
          result: t(`estimate.verdict.${estimateVerdict(first)}`),
          power: number.format(first.power),
          required: number.format(Math.round(estimate.required)),
        })}
        {first.clears && !clearsEasily(first)
          ? ` · ${t("estimate.margin", {
              margin: percent.format(first.margin),
            })}`
          : null}
      </p>
      {estimate.second ? (
        <SecondEstimate
          firstPoints={first.points}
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
      <p className="text-xs">{t("estimate.roughNote")}</p>
    </div>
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
    <div
      className="flex flex-col gap-0.5"
      data-testid="quest-estimate-second-details"
    >
      <p className="tabular-nums">
        {second.clears
          ? t(
              clearsEasily(second)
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
          <p data-testid="quest-estimate-given-up" key={given.index}>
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
