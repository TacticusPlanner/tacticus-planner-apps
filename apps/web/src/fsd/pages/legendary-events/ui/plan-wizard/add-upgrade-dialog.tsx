import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { characterIcon } from "@workspace/game-catalog"
import { groupByFaction } from "@workspace/game-domain"
import type { Rank, UnitId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Label } from "@workspace/ui/components/label"

import { numberFormat } from "@/shared/lib"
import {
  EntityIcon,
  RankSelect,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  UnitCombobox,
} from "@/shared/ui"
import { useFactionName } from "@/shared/unit-name"

import { seedRanks } from "../../model/plan-wizard/plan-seeds"
import type { SeedUpgrade } from "../../model/plan-wizard/plan-seeds"
import type { UpgradeRecommendation } from "../../model/plan-wizard/plan-upgrades"
import { rankBefore } from "../../model/plan-wizard/upgrades-step.model"
import type { PlanDraft } from "../../model/plan-wizard/use-plan-draft"
import { FarmingFacts, RankChange } from "./upgrade-facts"

/**
 * An upgrade of the player's own (REQ-294): a unit that plays in one of the lanes and the rank to
 * take it to, with the points it adds, what it takes and the top suggestion to compare it with.
 */
export function AddUpgradeDialog({
  draft,
  onClose,
  onCloseAutoFocus,
}: {
  draft: PlanDraft
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const factionName = useFactionName()
  const { inputs } = draft
  const [unitId, setUnitId] = useState<UnitId>()
  const [chosenRank, setRank] = useState<Rank>()
  const { groups, lockedIds } = useMemo(() => {
    const playable = new Set<string>(
      inputs.lanes.flatMap(({ lane }) => lane.availableUnitIds)
    )
    const owned = new Set(inputs.roster.map((unit) => unit.unitId as string))
    const units = inputs.units.filter(
      (unit) => playable.has(unit.id) && seedRanks(inputs, unit.id).length > 0
    )
    return {
      groups: groupByFaction(
        units
          .map((unit) => ({
            id: unit.id,
            name: inputs.nameOf(unit.id),
            faction: unit.faction,
          }))
          .toSorted((a, b) => a.name.localeCompare(b.name, i18n.language)),
        factionName
      ),
      lockedIds: new Set(
        units.filter((unit) => !owned.has(unit.id)).map((unit) => unit.id)
      ),
    }
  }, [inputs, factionName, i18n.language])
  const ranks = useMemo(
    () => (unitId ? seedRanks(inputs, unitId) : []),
    [inputs, unitId]
  )
  const rank = chosenRank ?? ranks[0]
  const upgrade: SeedUpgrade | null = unitId && rank ? { unitId, rank } : null
  const preview = upgrade ? draft.previewOwn(upgrade) : undefined

  return (
    <ResponsiveDialog
      data-testid="plan-wizard-add-upgrade"
      onCloseAutoFocus={onCloseAutoFocus}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      open
      width="narrow"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>
          {t("planWizard.upgrades.own.title")}
        </ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {t("planWizard.upgrades.own.description")}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="gap-4">
        <div className="grid gap-1.5">
          <Label className="text-xs text-muted-foreground">
            {t("planWizard.upgrades.own.unit")}
          </Label>
          <UnitCombobox
            className="sm:w-full"
            emptyText={t("planWizard.upgrades.own.noMatch")}
            groups={groups}
            lockedIds={lockedIds}
            onChange={(next) => {
              setUnitId(next)
              setRank(undefined)
            }}
            placeholder={t("planWizard.upgrades.own.pickUnit")}
            value={unitId}
          />
        </div>
        {unitId && rank ? (
          <RankSelect
            label={t("planWizard.upgrades.own.rank")}
            onChange={setRank}
            options={ranks}
            value={rank}
          />
        ) : null}
        {upgrade && preview !== undefined ? (
          <Preview draft={draft} preview={preview} upgrade={upgrade} />
        ) : null}
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <Button onClick={onClose} variant="outline">
          {t("teams.editor.cancel")}
        </Button>
        <Button
          data-testid="plan-wizard-add-upgrade-confirm"
          disabled={!preview}
          onClick={() => {
            if (!upgrade) return
            draft.addOwn(upgrade)
            onClose()
          }}
        >
          {t("planWizard.upgrades.own.confirm")}
        </Button>
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}

/** What the chosen upgrade adds and takes, any reason it adds nothing, and the top suggestion. */
function Preview({
  draft,
  upgrade: { unitId },
  preview,
}: {
  draft: PlanDraft
  upgrade: SeedUpgrade
  preview: ReturnType<PlanDraft["previewOwn"]>
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const number = numberFormat(i18n.language)
  const { shownRecommendations: shown, inputs } = draft
  if (!preview) {
    return (
      <p
        className="text-sm text-muted-foreground"
        data-testid="plan-wizard-add-upgrade-preview"
      >
        {t("planWizard.upgrades.own.notEstimated")}
      </p>
    )
  }
  const list = "recommendations" in shown ? shown.recommendations : []
  const topIndex = list.findIndex(
    (entry) => !entry.own && entry.unitId !== unitId
  )
  const note =
    preview.firstRun === null && !draft.planAnyway.active
      ? t("planWizard.upgrades.own.late", { run: draft.horizon })
      : preview.gain <= 0
        ? t("planWizard.upgrades.own.noGain")
        : null
  return (
    <div
      className="flex flex-col gap-1 rounded-xl border p-3 text-sm"
      data-testid="plan-wizard-add-upgrade-preview"
    >
      <span className="text-lg font-semibold tabular-nums">
        {t("planWizard.upgrades.gain", { points: number.format(preview.gain) })}
      </span>
      <RankChange
        from={
          inputs.roster.find((unit) => unit.unitId === unitId)?.rank ?? null
        }
        steps={preview.steps}
      />
      <FarmingFacts farming={preview} nowMs={draft.inputs.nowMs} />
      {note ? <p>{note}</p> : null}
      {topIndex === -1 ? null : (
        <TopSuggestion draft={draft} index={topIndex} list={list} />
      )}
    </div>
  )
}

/** The best suggestion that is not the chosen unit, in the same form as the player's pick. */
function TopSuggestion({
  draft,
  list,
  index,
}: {
  draft: PlanDraft
  list: readonly UpgradeRecommendation[]
  index: number
}) {
  const { t, i18n } = useTranslation("legendaryEvents")
  const top = list[index]
  const farming = draft.farmingOf(index)
  if (!top || !farming) return null
  return (
    <div
      className="mt-1 flex flex-col gap-1 border-t pt-2"
      data-testid="plan-wizard-add-upgrade-compare"
    >
      <span className="text-muted-foreground">
        {t("planWizard.upgrades.own.top")}
      </span>
      <span className="flex items-center gap-2 font-medium">
        <EntityIcon
          alt=""
          className="shrink-0 rounded-full"
          size="portrait-sm"
          src={characterIcon(top.unitId as UnitId)}
        />
        <span className="min-w-0">{draft.inputs.nameOf(top.unitId)}</span>
        <span className="ms-auto shrink-0 tabular-nums">
          {t("planWizard.upgrades.gain", {
            points: numberFormat(i18n.language).format(top.gain),
          })}
        </span>
      </span>
      <RankChange
        from={rankBefore(list, index, draft.inputs.roster)}
        steps={top.steps}
      />
      <FarmingFacts farming={farming} nowMs={draft.inputs.nowMs} />
    </div>
  )
}
