import { useId } from "react"
import { useTranslation } from "react-i18next"
import { ArrowRight } from "lucide-react"
import { characterIcon, shardIcon } from "@workspace/game-catalog"
import { progressionRarity } from "@workspace/game-domain"
import type { UnitId } from "@workspace/game-domain"
import { Badge } from "@workspace/ui/components/badge"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { cn } from "@workspace/ui/lib/utils"

import { useObjectiveLabel } from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { UnitPortrait } from "@/entities/unit"
import { useGoalLabels } from "@/features/legendary-event-goals"
import type { ScarcestResource } from "@/features/upgrade-farming"
import { formatShortDate, numberFormat, useDateLocale } from "@/shared/lib"
import {
  energyIconUrl,
  EntityIcon,
  HintTrigger,
  ObjectiveIcon,
  RankBadge,
  UpgradeIcon,
} from "@/shared/ui"

import {
  rankBefore,
  recommendationParts,
} from "../../model/plan-wizard/upgrades-step.model"
import type { UpgradeRecommendation } from "../../model/plan-wizard/plan-upgrades"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"

/**
 * One recommended upgrade: the unit, the points it adds, its rank now and after, what it takes and
 * when it is ready, and the objectives it helps by lane. The checkbox's label covers the whole card,
 * so a tap anywhere ticks it; the objectives' hints sit above that label.
 */
export function UpgradeCard({
  draft,
  index,
}: {
  draft: PlanDraft
  index: number
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const id = useId()
  const dateLocale = useDateLocale()
  const number = numberFormat(i18n.language)
  const { shownRecommendations: shown, inputs } = draft
  const list = "recommendations" in shown ? shown.recommendations : []
  const recommendation = list[index]
  const farming = draft.farmingOf(index)
  if (!recommendation || !farming) return null
  const { unitId } = recommendation
  const checked = draft.ticked.has(index)
  const owned = inputs.roster.find((unit) => unit.unitId === unitId)
  return (
    <li
      className={cn(
        "relative flex items-start gap-3 rounded-xl border interactive-surface p-3",
        checked && "border-primary bg-primary/10"
      )}
      data-testid="plan-wizard-upgrade"
      data-unit={unitId}
    >
      <Checkbox
        checked={checked}
        className="mt-3"
        id={id}
        onCheckedChange={() => draft.toggle(index)}
      />
      <UnitPortrait
        greyed={!owned}
        rarity={owned && progressionRarity(owned.progressionIndex)}
        size="portrait-sm"
        src={characterIcon(unitId as UnitId) ?? ""}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
        <div className="flex min-w-0 items-baseline gap-x-2">
          <label
            className="min-w-0 cursor-pointer font-medium after:absolute after:inset-0"
            htmlFor={id}
          >
            {inputs.nameOf(unitId)}
          </label>
          <span className="ms-auto shrink-0 font-medium tabular-nums">
            {t("planWizard.upgrades.gain", {
              points: number.format(recommendation.gain),
            })}
          </span>
        </div>
        <RankChange
          from={rankBefore(list, index, inputs.roster)}
          recommendation={recommendation}
        />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground tabular-nums">
          {farming.energy > 0 ? (
            <span className="flex items-center gap-1">
              <EntityIcon alt="" size="icon" src={energyIconUrl} />
              {t("planWizard.upgrades.energy", {
                energy: number.format(farming.energy),
              })}
            </span>
          ) : (
            <span>
              {recommendation.farmingDays > 0
                ? t("planWizard.upgrades.noEnergy")
                : t("planWizard.upgrades.inStock")}
            </span>
          )}
          <span>
            {t("planWizard.upgrades.ready", {
              date: formatShortDate(farming.readyMs, dateLocale),
            })}
          </span>
          {farming.scarcest ? <Scarcest resource={farming.scarcest} /> : null}
        </div>
        <Help inputs={inputs} recommendation={recommendation} />
      </div>
    </li>
  )
}

/** "Diamond I → Diamond II" with the rank icons, then what comes first: Unlock and the ascension the
 *  rank needs (spec: recommendations rank units up). */
function RankChange({
  from,
  recommendation,
}: {
  from: ReturnType<typeof rankBefore>
  recommendation: UpgradeRecommendation
}) {
  const { t } = useTranslation("legendaryEvents")
  const labels = useGoalLabels()
  const parts = recommendationParts(recommendation.steps)
  if (!parts) return null
  const ascension = parts.ascendsTo ? labels.progression(parts.ascendsTo) : null
  const first =
    parts.unlocksFirst && ascension
      ? t("planWizard.upgrades.unlocksAndAscendsFirst", { target: ascension })
      : parts.unlocksFirst
        ? t("planWizard.upgrades.unlocksFirst")
        : ascension
          ? t("planWizard.upgrades.ascendsFirst", { target: ascension })
          : null
  return (
    <>
      {parts.main.kind === "rank" ? (
        <span
          className="flex flex-wrap items-center gap-x-1.5"
          data-testid="plan-wizard-upgrade-rank"
        >
          {from ? (
            <>
              <RankBadge rank={from} />
              <ArrowRight
                aria-label={t("planWizard.upgrades.rankTo")}
                className="size-icon-sm text-muted-foreground"
              />
            </>
          ) : null}
          <RankBadge rank={parts.main.rank} />
        </span>
      ) : (
        <span>{labels.step(parts.main)}</span>
      )}
      {first ? (
        <span
          className="text-muted-foreground"
          data-testid="plan-wizard-upgrade-first"
        >
          {first}
        </span>
      ) : null}
    </>
  )
}

/** The resource most of the energy goes to, with how many are missing. */
function Scarcest({ resource }: { resource: ScarcestResource }) {
  const { t, i18n } = useTranslation(["legendaryEvents", "upgrades"])
  const count = numberFormat(i18n.language).format(resource.missing)
  return (
    <span
      className="flex min-w-0 items-center gap-1"
      data-testid="plan-wizard-upgrade-scarcest"
    >
      {resource.kind === "upgrade" ? (
        <UpgradeIcon id={resource.id} rarity={resource.rarity} size="icon" />
      ) : (
        <EntityIcon
          alt=""
          size="icon"
          src={shardIcon(resource.kind === "shards" ? "Regular" : "Mythic")}
        />
      )}
      {t("legendaryEvents:planWizard.upgrades.scarcest", {
        count: resource.missing,
        amount: count,
        name:
          resource.kind === "upgrade"
            ? t(`upgrades:${resource.id}` as never, {
                defaultValue: resource.name,
              })
            : t(
                `legendaryEvents:planWizard.upgrades.resource.${resource.kind}`,
                { count: resource.missing }
              ),
      })}
    </span>
  )
}

/** The objectives the upgrade helps, as icons by lane (REQ-342), then the largest gain in words. Also
 *  says when the player already has goals for it. */
function Help({
  recommendation: { help, alreadyPlanned },
  inputs,
}: {
  recommendation: UpgradeRecommendation
  inputs: PlanDraft["inputs"]
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const objectiveLabel = useObjectiveLabel()
  const describe = (laneId: LegendaryEventLaneId, index: number) => {
    const objective = inputs.event[laneId].unitsRestrictions.find(
      (entry) => entry.index === index
    )
    return objective ? { index, ...objectiveLabel(objective) } : null
  }
  if (help.lanes.length === 0 && !alreadyPlanned) return null
  const { most } = help
  const lanes = help.lanes.map(({ laneId, objectiveIndexes }) => ({
    laneId,
    name: t(`lanes.${laneId}`),
    objectives: objectiveIndexes.flatMap(
      (index) => describe(laneId, index) ?? []
    ),
  }))
  const labelList = new Intl.ListFormat(i18n.language, {
    style: "short",
    type: "unit",
  })
  const mostLabel = most && describe(most.laneId, most.objectiveIndex)?.label
  return (
    <>
      <div
        className="flex flex-wrap items-center gap-x-3 gap-y-1"
        data-testid="plan-wizard-upgrade-helps"
      >
        {lanes.length > 0 ? (
          // One target for every lane: wrapped rows sit too close together for one each. Above the
          // card's stretched label, so a tap names the objectives instead of ticking.
          <HintTrigger
            className="relative z-10 flex-wrap gap-x-3 gap-y-1"
            hint={
              <ul className="flex flex-col gap-2">
                {lanes.map(({ laneId, name, objectives }) => (
                  <li className="flex flex-col gap-1" key={laneId}>
                    <span className="font-medium">{name}</span>
                    <ul className="flex flex-col gap-1">
                      {objectives.map(({ index, label, icon }) => (
                        <li className="flex items-center gap-2" key={index}>
                          <ObjectiveIcon icon={icon} />
                          {label}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            }
            label={lanes
              .map(({ name, objectives }) =>
                t("planWizard.upgrades.helps", {
                  lane: name,
                  objectives: labelList.format(
                    objectives.map(({ label }) => label)
                  ),
                })
              )
              .join("; ")}
            touchTarget
          >
            {lanes.map(({ laneId, name, objectives }) => (
              <span
                aria-hidden="true"
                className="flex items-center gap-1.5"
                key={laneId}
              >
                <span className="text-muted-foreground">{name}</span>
                {objectives.map(({ index, icon }) => (
                  <ObjectiveIcon icon={icon} key={index} />
                ))}
              </span>
            ))}
          </HintTrigger>
        ) : null}
        {/* On this row, so a goal the player already has costs the card no line of its own. */}
        {alreadyPlanned ? (
          <Badge variant="outline">
            {t("planWizard.upgrades.alreadyPlanned")}
          </Badge>
        ) : null}
      </div>
      {most && mostLabel ? (
        <p
          className="text-xs text-muted-foreground tabular-nums"
          data-testid="plan-wizard-upgrade-most"
        >
          {t(
            most.fromBattle > 0
              ? "planWizard.upgrades.most"
              : "planWizard.upgrades.mostNew",
            {
              lane: t(`lanes.${most.laneId}`),
              objective: mostLabel,
              from: most.fromBattle,
              to: most.toBattle,
            }
          )}
        </p>
      ) : null}
    </>
  )
}
