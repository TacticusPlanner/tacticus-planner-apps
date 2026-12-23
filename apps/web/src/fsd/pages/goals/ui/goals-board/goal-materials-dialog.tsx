import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { Check, ChevronDown } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Pressable } from "@workspace/ui/components/pressable"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { cn } from "@workspace/ui/lib/utils"

import { GoalTypeBadge } from "@/entities/goal"
import { PlannedMaterialDetailsBody } from "@/features/daily-raids"
import {
  GoalUnitIcon,
  LockedNodesOf,
  useGoalCatalog,
  useGoalMaterials,
} from "@/features/goal-planning"
import type {
  GoalMaterial,
  GoalMaterialsState,
  GoalRow,
  GoalUpgradeCoverage,
  usePlanInsights,
} from "@/features/goal-planning"
import { numberFormat } from "@/shared/lib"
import {
  EmptyState,
  ErrorAlert,
  FILTER_CHIP_CLASS_NAME,
  ListDivider,
  RarityIcon,
  ResourceChipList,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  SegmentedControl,
  UpgradeIcon,
} from "@/shared/ui"

import {
  goalMaterialsView,
  predictedTargetReason,
  useGoalOtherResources,
  withPausedLevelNeed,
} from "../../model/goals-board/goal-materials-view"
import type {
  GoalMaterialGroup,
  GoalMaterialsKind,
} from "../../model/goals-board/goal-materials-view"
import { deriveGoalRowData } from "../../model/goals-board/goal-row-data"
import type {
  GoalRowData,
  GoalRowSources,
} from "../../model/goals-board/goal-row-data"
import { goalAbilityIds } from "../../model/shared/goal-ability-ids"
import { GoalTargetDisplay } from "../shared/goal-progress-visuals"

/**
 * Every material one goal needs, read-only (goal-materials-list): the base materials to farm or the
 * upgrades crafted from them, by rarity, each with what the goal holds of it. A base material opens
 * where to farm it under its row, and the goal's other resources (XP books, gold, badges) close the
 * list. Opened from the goal's "…" menu, whose button gets the focus back (`opener`).
 */
export function GoalMaterialsDialog({
  row,
  plan,
  sources,
  opener,
  onOpenChange,
}: {
  row: GoalRow
  plan: ReturnType<typeof usePlanInsights>
  /** The page's per-goal maps, for the goal's target and its other resources. */
  sources: GoalRowSources
  opener: HTMLElement | null
  onOpenChange: (open: boolean) => void
}) {
  const { t, i18n } = useTranslation(["common", "progression"])
  const catalog = useGoalCatalog()
  const name = catalog.getEntityName(row.entityType, row.entityId)
  const { state, retry } = useGoalMaterials(row.goalId, plan)
  const data = deriveGoalRowData(
    row,
    withPausedLevelNeed(row.goalId, sources, state),
    t,
    i18n.resolvedLanguage
  )

  const predicted = predictedTargetReason(row.entityType, data.progress)

  return (
    <ResponsiveDialog
      data-testid="goal-materials-dialog"
      onCloseAutoFocus={(event) => {
        // Opened from state, not a Radix trigger: hand focus back to the goal's menu button.
        if (!opener?.isConnected) return
        event.preventDefault()
        opener.focus()
      }}
      onOpenChange={onOpenChange}
      open
      width="form"
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>
          {t("goals.materials.title", { unit: name })}
        </ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {state.status === "ready" && !state.inPlan
            ? t("goals.materials.descriptionPaused")
            : t("goals.materials.description")}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <GoalUnitIcon
            className="shrink-0"
            entityId={row.entityId}
            entityType={row.entityType}
            name={name}
          />
          <GoalTypeBadge entityType={row.entityType} type={row.goalType} />
          {/* An Upgrade goal's target is its materials, which the list below shows in full. */}
          {row.goalType === "Upgrade" ? null : (
            <GoalTargetDisplay
              abilityIds={goalAbilityIds(row.entityType, row.entityId, catalog)}
              entityType={row.entityType}
              progress={data.progress}
            />
          )}
        </div>
        {/* The target above carries the Unconfirmed chip; touch users can't hover it for the reason. */}
        {predicted ? (
          <p className="text-sm text-muted-foreground">
            {t(`progression:unconfirmed.${predicted}`)}
          </p>
        ) : null}
        <GoalMaterialsContent
          data={data}
          onRetry={retry}
          row={row}
          state={state}
        />
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <Button onClick={() => onOpenChange(false)} variant="outline">
          {t("common.close")}
        </Button>
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}

function GoalMaterialsContent({
  row,
  state,
  data,
  onRetry,
}: {
  row: GoalRow
  state: GoalMaterialsState
  data: GoalRowData
  onRetry: () => void
}) {
  const { t } = useTranslation()
  if (state.status === "loading") {
    return (
      <div
        aria-busy="true"
        className="grid gap-3"
        data-testid="goal-materials-loading"
      >
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-5 w-32" />
        {["first", "second", "third", "fourth"].map((key) => (
          <div className="flex min-h-11 items-center gap-3" key={key}>
            <Skeleton className="size-icon-lg shrink-0" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="ml-auto h-8 w-16" />
          </div>
        ))}
      </div>
    )
  }
  if (state.status === "error") {
    return (
      <ErrorAlert onRetry={onRetry}>
        {t("goals.materials.loadError")}
      </ErrorAlert>
    )
  }
  return (
    <>
      <GoalMaterialsList
        coverage={state.coverage}
        materials={state.materials}
      />
      <OtherResources data={data} row={row} />
    </>
  )
}

function GoalMaterialsList({
  materials,
  coverage,
}: {
  materials: readonly GoalMaterial[]
  coverage: GoalUpgradeCoverage | undefined
}) {
  const { t } = useTranslation()
  const [kind, setKind] = useState<GoalMaterialsKind>("base")
  const [missingOnly, setMissingOnly] = useState(false)
  if (materials.length === 0) {
    return (
      <EmptyState
        size="compact"
        testId="goal-materials-empty"
        title={t(
          coverage === "full"
            ? "goals.materials.covered"
            : "goals.materials.nothing"
        )}
      />
    )
  }

  const hasCrafted = materials.some((material) => material.crafted)
  // The plan can recompute under the open dialog and leave no crafted upgrades to choose.
  const shownKind = hasCrafted ? kind : "base"
  const view = goalMaterialsView(materials, shownKind, missingOnly)
  const craftedHeld = materials.some(
    (material) => material.crafted && material.held > 0
  )
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {hasCrafted ? (
          <SegmentedControl
            label={t("goals.materials.show")}
            onValueChange={setKind}
            options={[
              { value: "base", label: t("goals.materials.base") },
              { value: "crafted", label: t("goals.materials.crafted") },
            ]}
            testId="goal-materials-kind"
            value={shownKind}
          />
        ) : null}
        <ToggleGroup
          onValueChange={(values) => setMissingOnly(values.includes("missing"))}
          spacing={1}
          type="multiple"
          value={missingOnly ? ["missing"] : []}
          variant="outline"
        >
          <ToggleGroupItem className={FILTER_CHIP_CLASS_NAME} value="missing">
            {t("goals.materials.missingOnly")}
          </ToggleGroupItem>
        </ToggleGroup>
        <span
          className="text-sm text-muted-foreground tabular-nums"
          data-testid="goal-materials-ready"
        >
          {t("goals.materials.ready", {
            ready: view.ready,
            total: view.total,
          })}
        </span>
      </div>
      {shownKind === "base" && craftedHeld ? (
        <p className="text-sm text-muted-foreground">
          {t("goals.materials.craftedCounted")}
        </p>
      ) : null}
      {coverage === "partial" ? (
        <p className="text-sm text-muted-foreground">
          {t("goals.materials.partlyCovered")}
        </p>
      ) : null}
      {view.total === 0 ? (
        <EmptyState size="compact" title={t("goals.materials.allCrafted")} />
      ) : view.groups.length === 0 ? (
        <EmptyState
          actions={
            <Button
              onClick={() => setMissingOnly(false)}
              size="sm"
              variant="outline"
            >
              {t("goals.materials.showAll")}
            </Button>
          }
          size="compact"
          title={t("goals.materials.noneMissing")}
          variant="no-match"
        />
      ) : (
        <MaterialGroups groups={view.groups} />
      )}
    </>
  )
}

function MaterialGroups({ groups }: { groups: readonly GoalMaterialGroup[] }) {
  const { t } = useTranslation(["common", "progression"])
  // One open at a time: each open row runs the raid plan.
  const [openId, setOpenId] = useState<string | null>(null)
  return groups.map((group) => {
    const label = t("goals.insights.upgradesOfRarity", {
      rarity: t(`progression:rarities.${group.rarity}`),
    })
    return (
      <section
        aria-label={label}
        className="flex flex-col gap-1"
        key={group.rarity}
      >
        <ListDivider
          heading="h3"
          icon={<RarityIcon rarity={group.rarity} />}
          label={label}
        />
        <ul className="flex flex-col divide-y">
          {group.rows.map((material) => (
            <MaterialRow
              key={material.id}
              material={material}
              onToggle={() =>
                setOpenId((current) =>
                  current === material.id ? null : material.id
                )
              }
              open={openId === material.id}
            />
          ))}
        </ul>
      </section>
    )
  })
}

function MaterialRow({
  material,
  open,
  onToggle,
}: {
  material: GoalMaterial
  open: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation()
  const detailsId = useId()
  // A crafted upgrade isn't farmed, so it has nothing to open.
  if (material.crafted) {
    return (
      <li className="flex min-h-11 items-center gap-3 py-1 pointer-coarse:min-h-12">
        <MaterialFigures material={material} />
        <span aria-hidden className="size-icon-sm shrink-0" />
      </li>
    )
  }
  return (
    <li>
      <Pressable
        aria-controls={detailsId}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-3 rounded-md py-1 text-left pointer-coarse:min-h-12"
        onClick={onToggle}
      >
        <MaterialFigures material={material} />
        <ChevronDown
          aria-hidden
          className={cn(
            "size-icon-sm shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </Pressable>
      <div className="pt-1 pb-3 pl-11" hidden={!open} id={detailsId}>
        {open ? (
          <>
            <p className="text-xs text-muted-foreground">
              {t("goals.materials.acrossGoals")}
            </p>
            <PlannedMaterialDetailsBody
              LockedNodes={LockedNodesOf}
              projectId={null}
              resourceId={material.id}
            />
          </>
        ) : null}
      </div>
    </li>
  )
}

function MaterialFigures({ material }: { material: GoalMaterial }) {
  const { t, i18n } = useTranslation()
  const format = numberFormat(i18n.resolvedLanguage)
  const { missing, takenAhead } = material
  return (
    <>
      <UpgradeIcon
        className="shrink-0"
        crafted={material.crafted}
        id={material.id}
        rarity={material.rarity}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm wrap-break-word">{material.label}</span>
        {takenAhead > 0 ? (
          <span className="text-xs text-muted-foreground">
            {t("goals.materials.takenAhead", {
              amount: format.format(takenAhead),
              count: takenAhead,
            })}
          </span>
        ) : null}
      </span>
      <span className="flex shrink-0 flex-col items-end text-sm tabular-nums">
        <span className="font-medium">
          {t("goals.materials.heldOfNeed", {
            held: format.format(material.held),
            need: format.format(material.need),
          })}
        </span>
        {missing > 0 ? (
          <span className="text-xs text-muted-foreground">
            {t("goals.materials.missing", {
              amount: format.format(missing),
              count: missing,
            })}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-xs text-success-foreground">
            <Check aria-hidden className="size-icon-sm" />
            {t("goals.materials.rowReady")}
          </span>
        )}
      </span>
    </>
  )
}

/** XP books, gold, badges and components: the chips of the goal's own row. */
function OtherResources({ row, data }: { row: GoalRow; data: GoalRowData }) {
  const { t } = useTranslation()
  const chips = useGoalOtherResources(row, data)
  if (chips.length === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <ListDivider heading="h3" label={t("goals.materials.alsoNeeds")} />
      <ResourceChipList chips={chips} testIdPrefix="goal-materials-resource" />
    </section>
  )
}
