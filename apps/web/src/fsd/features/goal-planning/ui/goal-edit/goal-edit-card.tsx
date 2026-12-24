import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  isProgression,
  lastRank,
  maxAbilityLevelFor,
  rankAt,
  rankOrder,
} from "@workspace/game-domain"
import type { Progression, Rank, UpgradeId } from "@workspace/game-domain"
import type { MowStorageModel } from "@workspace/game-catalog"

import type { FarmingStrategy, GoalDetail } from "@/entities/goal"
import { additionalTargetOptions } from "@/entities/goal-farming"
import type {
  Character,
  UpgradeWithFarmLocations,
} from "@/entities/rank-lookup"
import { RankBadge } from "@/shared/ui"

import {
  characterRelevantUpgradeQuantities,
  linkedRankEndBeyond,
  mowRelevantUpgradeQuantities,
} from "../../model/goal-creation-form/goal-spec-builder"
import type { LinkedRankEnd } from "../../model/goal-creation-form/goal-spec-builder"
import type { useProgressionPreview } from "../../model/goal-creation-form/use-progression-preview"
import type { GoalFormIssueView } from "../../model/goal-creation-form/use-goal-validation-state"
import {
  isGoalTargetDraftChanged,
  withUpgradeRange,
} from "../../model/target-edit/goal-target-edit"
import type { GoalTargetDraft } from "../../model/target-edit/goal-target-edit"
import { AbilityGoalCard } from "../goal-card/ability-goal-card"
import { AscensionGoalCard } from "../goal-card/ascension-goal-card"
import type { ResourcePreview } from "../goal-card/card-parts"
import { RankGoalCard } from "../goal-card/rank-goal-card"
import { UnlockGoalCard } from "../goal-card/unlock-goal-card"
import { UpgradeGoalCard } from "../goal-card/upgrade-goal-card"
import { ManualXpField } from "../shared/manual-xp-field"
import { OptionalRangeField } from "../shared/optional-range-field"

type UpgradeUnits = {
  getCharacter: (id: never) => Character | undefined
  mowsById: ReadonlyMap<string, MowStorageModel> | undefined
}

const LOADING: ResourcePreview = { state: "loading", missingUpgrades: [] }

const rankOptions = rankOrder.map((rank, index) => ({
  value: index,
  label: <RankBadge rank={rank} />,
}))
// The Upgrade range of a Machine of War's ability tracks (Characters use the rank range).
const abilityLevelOptions = Array.from(
  { length: maxAbilityLevelFor("Mow") },
  (_, index) => ({ value: index + 1, label: index + 1 })
)

/**
 * The goal's card in edit mode: the draft adapted to the same per-kind card creation renders, with the
 * unit and goal type fixed and no milestones. Edit-only parts (the goal's own sources or farming
 * locations, its notes) are passed in by the form.
 */
export function GoalEditCard({
  detail,
  current,
  draft,
  onChange,
  issues,
  takenKeys,
  rarityCap,
  previews,
  farmingStrategy,
  onFarmingStrategyChange,
  manualXp,
  onManualXpChange,
  upgradesById,
  ownedQuantities,
  units,
  portalContainer,
  sources,
  mythic,
  note,
  links,
  linkedRanks = [],
}: {
  detail: GoalDetail
  /** The unit's live rank and progression from the synced roster, for the ladders' Current marker
   * (the goal's stored start may be behind it once the unit has progressed). */
  current?: {
    rank?: Rank
    progression?: Progression
    ability?: { active: number; passive: number }
  }
  draft: GoalTargetDraft | null
  onChange: (draft: GoalTargetDraft) => void
  issues: readonly GoalFormIssueView[]
  /** Target keys other in-flight goals of this unit and kind hold. */
  takenKeys: ReadonlySet<string>
  rarityCap: number
  previews: {
    progressionPreview: ReturnType<typeof useProgressionPreview>
    resourcePreview: ResourcePreview | undefined
  }
  farmingStrategy: FarmingStrategy
  onFarmingStrategyChange: (value: FarmingStrategy) => void
  manualXp: boolean
  onManualXpChange: (value: boolean) => void
  upgradesById: ReadonlyMap<UpgradeId, UpgradeWithFarmLocations>
  ownedQuantities?: ReadonlyMap<string, number>
  units: UpgradeUnits
  portalContainer: HTMLElement | null
  sources?: ReactNode
  mythic?: ReactNode
  note?: ReactNode
  /** Upgrade goals: the "Counts toward" field. */
  links?: ReactNode
  /** Upgrade goals: the Rank targets of the goals it counts toward (its quantities reach their ends). */
  linkedRanks?: readonly LinkedRankEnd[]
}) {
  const resourcePreview = previews.resourcePreview ?? LOADING

  if (!draft) {
    return (
      <UnlockGoalCard
        entityType={detail.entityType === "Mow" ? "Mow" : "Character"}
        note={note}
        sources={sources}
      />
    )
  }
  switch (draft.kind) {
    case "Rank": {
      const start = rankAt(detail.config.rank?.start ?? 0)
      // A stored partial-slot target the creation form doesn't offer for this rank stays selectable.
      const offered = additionalTargetOptions(draft.end)
      return (
        <RankGoalCard
          additionalTargetChoices={
            offered.includes(draft.additional)
              ? offered
              : [...offered, draft.additional]
          }
          extra={
            <ManualXpField checked={manualXp} onChange={onManualXpChange} />
          }
          farmingStrategy={farmingStrategy}
          issues={issues}
          mode="edit"
          mythic={mythic}
          note={note}
          onChange={(value) => {
            const endChanged = value.end !== draft.end
            onChange({
              kind: "Rank",
              end: value.end,
              // A partial-slot choice only exists for some ranks: fall back to a clean boundary.
              additional:
                !endChanged ||
                additionalTargetOptions(value.end).includes(value.additional)
                  ? value.additional
                  : "None",
            })
          }}
          onFarmingStrategyChange={onFarmingStrategyChange}
          current={current?.rank}
          preview={resourcePreview}
          start={start}
          takenKeys={takenKeys}
          value={{ end: draft.end, additional: draft.additional }}
        />
      )
    }
    case "Ascension": {
      const start = detail.config.progression?.start
      return (
        <AscensionGoalCard
          current={current?.progression}
          issues={issues}
          mode="edit"
          note={note}
          onChange={(end) => onChange({ kind: "Ascension", end })}
          preview={previews.progressionPreview}
          sources={sources}
          start={start && isProgression(start) ? start : "Common:None"}
          takenKeys={takenKeys}
          value={draft.end}
        />
      )
    }
    case "Ability": {
      const ability = detail.config.ability
      const start = {
        active: ability?.activeStart ?? 0,
        passive: ability?.passiveStart ?? 0,
      }
      // An untouched track may be stored below its start; it reads, and is sent, as "no change".
      const changed = isGoalTargetDraftChanged(detail, draft)
      const value = {
        active: changed
          ? draft.activeEnd
          : Math.max(draft.activeEnd, start.active),
        passive: changed
          ? draft.passiveEnd
          : Math.max(draft.passiveEnd, start.passive),
      }
      return (
        <AbilityGoalCard
          current={current?.ability}
          entityType={detail.entityType === "Mow" ? "Mow" : "Character"}
          extra={
            detail.entityType === "Mow" ? undefined : (
              <ManualXpField checked={manualXp} onChange={onManualXpChange} />
            )
          }
          issues={issues}
          mode="edit"
          mythic={mythic}
          note={note}
          onChange={(next) =>
            onChange({
              kind: "Ability",
              activeEnd: next.active,
              passiveEnd: next.passive,
            })
          }
          preview={previews.resourcePreview}
          rarityCap={rarityCap}
          sources={sources}
          start={start}
          value={value}
        />
      )
    }
    case "Upgrade":
      return (
        <EditUpgradeCard
          detail={detail}
          draft={draft}
          issues={issues}
          linkedRanks={linkedRanks}
          links={links}
          mythic={mythic}
          note={note}
          onChange={onChange}
          ownedQuantities={ownedQuantities}
          portalContainer={portalContainer}
          preview={resourcePreview}
          sources={sources}
          units={units}
          upgradesById={upgradesById}
        />
      )
  }
}

/** The Upgrade goal's card: the range(s) it was created against, its materials and "Add material". */
function EditUpgradeCard({
  detail,
  draft,
  onChange,
  issues,
  preview,
  upgradesById,
  ownedQuantities,
  units,
  portalContainer,
  sources,
  mythic,
  note,
  links,
  linkedRanks,
}: {
  detail: GoalDetail
  draft: Extract<GoalTargetDraft, { kind: "Upgrade" }>
  onChange: (draft: GoalTargetDraft) => void
  issues: readonly GoalFormIssueView[]
  preview: ResourcePreview
  upgradesById: ReadonlyMap<UpgradeId, UpgradeWithFarmLocations>
  ownedQuantities?: ReadonlyMap<string, number>
  units: UpgradeUnits
  portalContainer: HTMLElement | null
  sources?: ReactNode
  mythic?: ReactNode
  note?: ReactNode
  /** Upgrade goals: the "Counts toward" field. */
  links?: ReactNode
  linkedRanks: readonly LinkedRankEnd[]
}) {
  const { t } = useTranslation()
  // The materials a range needs, with how many — as in creation (to a linked Rank goal's end past it).
  const requiredFor = (
    ranges: Pick<typeof draft, "rankRange" | "activeRange" | "passiveRange">
  ): ReadonlyMap<UpgradeId, number> => {
    if (detail.entityType === "Character") {
      const character = units.getCharacter(detail.entityId as never)
      if (!character) return new Map()
      const end = ranges.rankRange ? rankAt(ranges.rankRange.end) : lastRank
      return characterRelevantUpgradeQuantities(
        character,
        rankAt(ranges.rankRange?.start ?? 0),
        end,
        upgradesById,
        linkedRankEndBeyond(end, linkedRanks)
      )
    }
    const mow = units.mowsById?.get(detail.entityId)
    return mow
      ? mowRelevantUpgradeQuantities(mow, upgradesById, {
          activeRange: ranges.activeRange,
          passiveRange: ranges.passiveRange,
        })
      : new Map()
  }
  // What the picker offers: the current range's materials.
  const choices = requiredFor(draft)
  // A changed range refreshes the materials for it (see `withUpgradeRange`).
  const changeRange = (ranges: Parameters<typeof withUpgradeRange>[1]) =>
    onChange(withUpgradeRange(draft, ranges, requiredFor))

  return (
    <UpgradeGoalCard
      choices={choices}
      issues={issues}
      links={links}
      mode="edit"
      mythic={mythic}
      note={note}
      onAdd={(added) =>
        onChange({ ...draft, targets: [...draft.targets, ...added] })
      }
      onQuantityChange={(id, quantity) =>
        onChange({
          ...draft,
          targets: draft.targets.map((entry) =>
            entry.upgradeId === id ? { ...entry, quantity } : entry
          ),
        })
      }
      onRemove={(id) =>
        onChange({
          ...draft,
          targets: draft.targets.filter((entry) => entry.upgradeId !== id),
        })
      }
      ownedQuantities={ownedQuantities}
      preview={preview}
      ranges={
        detail.entityType === "Mow" ? (
          <>
            <OptionalRangeField
              label={t("goals.create.upgrade.range.primary")}
              onChange={(activeRange) => changeRange({ activeRange })}
              options={abilityLevelOptions}
              portalContainer={portalContainer}
              testId="goal-target-upgrade-range-primary"
              value={draft.activeRange}
            />
            <OptionalRangeField
              label={t("goals.create.upgrade.range.secondary")}
              onChange={(passiveRange) => changeRange({ passiveRange })}
              options={abilityLevelOptions}
              portalContainer={portalContainer}
              testId="goal-target-upgrade-range-secondary"
              value={draft.passiveRange}
            />
          </>
        ) : (
          <OptionalRangeField
            label={t("goals.create.upgrade.range.rank")}
            onChange={(rankRange) => changeRange({ rankRange })}
            options={rankOptions}
            portalContainer={portalContainer}
            testId="goal-target-upgrade-range-rank"
            value={draft.rankRange}
          />
        )
      }
      sources={sources}
      targets={draft.targets}
      upgradesById={upgradesById}
    />
  )
}
