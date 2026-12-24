import { useId } from "react"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"
import { characterIcon } from "@workspace/game-catalog"
import { progressionRarity } from "@workspace/game-domain"
import type { UnitId } from "@workspace/game-domain"
import { Badge } from "@workspace/ui/components/badge"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { IconButton } from "@workspace/ui/components/icon-button"
import { cn } from "@workspace/ui/lib/utils"

import { useObjectiveLabel } from "@/entities/legendary-event"
import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { UnitPortrait } from "@/entities/unit"
import { numberFormat } from "@/shared/lib"
import { HintTrigger, ObjectiveIcon } from "@/shared/ui"

import { rankBefore } from "../../model/plan-wizard/upgrades-step.model"
import type { UpgradeRecommendation } from "../../model/plan-wizard/plan-upgrades"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import { FarmingFacts, RankChange } from "./upgrade-facts"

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
        <div className="flex min-w-0 items-center gap-x-2">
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
          {/* Above the card's stretched label, like the hints. */}
          <IconButton
            className="relative z-10 -my-1.5 -me-1.5"
            data-testid="plan-wizard-upgrade-remove"
            label={t(
              recommendation.own
                ? "planWizard.upgrades.own.remove"
                : "planWizard.upgrades.skip",
              { name: inputs.nameOf(unitId) }
            )}
            onClick={() =>
              recommendation.own
                ? draft.removeOwn(unitId)
                : draft.skipUnit(unitId)
            }
            size="icon-sm"
          >
            <X aria-hidden="true" />
          </IconButton>
        </div>
        <RankChange
          from={rankBefore(list, index, inputs.roster)}
          steps={recommendation.steps}
        />
        <FarmingFacts farming={farming} nowMs={inputs.nowMs} />
        <Help inputs={inputs} recommendation={recommendation} />
      </div>
    </li>
  )
}

/** The objectives the upgrade helps, as icons by lane (REQ-342), then the largest gain in words. Also
 *  says when the player already has goals for it. */
function Help({
  recommendation: { help, alreadyPlanned, own },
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
  if (help.lanes.length === 0 && !alreadyPlanned && !own) return null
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
        {own ? (
          <Badge variant="secondary">
            {t("planWizard.upgrades.own.badge")}
          </Badge>
        ) : null}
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
