import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import type { Rarity } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Field, FieldLabel } from "@workspace/ui/components/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Slider } from "@workspace/ui/components/slider"
import { Switch } from "@workspace/ui/components/switch"

import { apiErrorText } from "@/shared/api"
import { useCatalogDataset } from "@/shared/local-data"
import {
  energyIconUrl,
  EntityIcon,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  SegmentedControl,
} from "@/shared/ui"

import { energySourceLabel, toDailyEnergyTiers } from "../model/energy-tiers"
import { xpBookRarityOptions } from "../model/types"
import { usePlanningSettingsEditor } from "../model/use-planning-settings-editor"
import { RaidLocationsField } from "./raid-locations-field"
import { XpIncomeField } from "./xp-income-field"

/**
 * The one Planning Settings dialog, reused from both Plan > Goals (`/plan/goals`) and Dailies >
 * Raids (Today) and Plan > Schedule, each opened from its page header's Settings button. Lives here rather than under a page so neither page imports the other
 * (`expose-planning-settings-from-dailies`). Callers own their own open state; this component is
 * only mounted while `open` should be true.
 */
export function PlanningSettingsDialog({
  open,
  onOpenChange,
  onCloseAutoFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Where focus goes on close, when a changed setting can remove the button that opened it. */
  onCloseAutoFocus?: (event: Event) => void
}) {
  const { t } = useTranslation(["common", "progression"])
  const [error, setError] = useState<string | null>(null)
  const editor = usePlanningSettingsEditor((caught) => {
    setError(apiErrorText(caught, t("goals.planningSettings.error")))
  })
  /** A change starts clean: the previous one's error no longer applies. */
  const change = (apply: () => void) => {
    setError(null)
    apply()
  }
  const tiersRead = useCatalogDataset("global-values", toDailyEnergyTiers)
  const tiers = tiersRead.status === "ready" ? tiersRead.data : null
  const { dailyEnergy } = editor
  const tier = tiers?.find((candidate) => candidate.energy === dailyEnergy)
  // An energy value off the ladder only parks the slider at its first tier.
  const tierIndex = tier && tiers ? tiers.indexOf(tier) : 0
  const tierEnergy = (index: number | undefined) =>
    index === undefined ? undefined : tiers?.[index]?.energy

  return (
    <ResponsiveDialog
      data-testid="planning-settings-dialog"
      width="form"
      onCloseAutoFocus={onCloseAutoFocus}
      onOpenChange={onOpenChange}
      open={open}
    >
      <ResponsiveDialogHeader>
        <ResponsiveDialogTitle>
          {t("goals.planningSettings.title")}
        </ResponsiveDialogTitle>
        <ResponsiveDialogDescription>
          {t("goals.planningSettings.description")}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>

      <ResponsiveDialogBody className="gap-6">
        <Field>
          <FieldLabel>{t("goals.planningSettings.dailyEnergy")}</FieldLabel>
          <p
            className="flex items-center gap-1.5 text-sm font-medium"
            data-testid="planning-settings-energy-value"
          >
            <EntityIcon
              size="icon"
              alt=""
              className="shrink-0"
              src={energyIconUrl}
            />
            {tier
              ? `${tier.energy} · ${energySourceLabel(tier.source)}`
              : dailyEnergy}
          </p>
          {tiers ? (
            <>
              <Slider
                aria-label={t("goals.planningSettings.dailyEnergy")}
                data-testid="planning-settings-energy"
                min={0}
                max={tiers.length - 1}
                step={1}
                value={[tierIndex]}
                onValueChange={([value]) => {
                  const energy = tierEnergy(value)
                  if (energy !== undefined) editor.previewDailyEnergy(energy)
                }}
                onValueCommit={([value]) => {
                  const energy = tierEnergy(value)
                  if (energy === undefined) return
                  change(() => editor.commitDailyEnergy(energy))
                }}
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{tiers[0]?.energy}</span>
                <span>{tiers.at(-1)?.energy}</span>
              </div>
            </>
          ) : (
            // Until global-values loads there are no tiers to slide between.
            <Skeleton
              className="h-9 w-full"
              data-testid="planning-settings-energy-loading"
            />
          )}
        </Field>

        <Field>
          <FieldLabel>{t("goals.planningSettings.xpBookRarity")}</FieldLabel>
          <Select
            onValueChange={(value) => {
              change(() => editor.changeXpBookRarity(value as Rarity))
            }}
            value={editor.xpBookRarity}
          >
            <SelectTrigger
              className="w-full"
              data-testid="planning-settings-xp-book-rarity"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {xpBookRarityOptions.map((rarity) => (
                <SelectItem key={rarity} value={rarity}>
                  {t(`progression:rarities.${rarity}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground">
            {t("goals.planningSettings.xpBookRarityHint")}
          </p>
        </Field>

        <XpIncomeField
          bookRarity={editor.xpBookRarity}
          income={editor.xpIncome}
          settingsStatus={editor.settingsStatus}
          onRetrySettings={editor.retrySettings}
          onChange={(income) => change(() => editor.changeXpIncome(income))}
        />

        <div className="flex flex-col gap-2">
          <SegmentedControl
            label={t("goals.planningSettings.raidOrder")}
            onValueChange={(order) => {
              change(() => editor.changeCombineGoals(order === "combined"))
            }}
            options={[
              {
                value: "byPriority",
                label: t("goals.planningSettings.raidOrderByPriority"),
              },
              {
                value: "combined",
                label: t("goals.planningSettings.raidOrderCombined"),
              },
            ]}
            stacked
            testId="planning-settings-raid-order"
            value={editor.combineGoals ? "combined" : "byPriority"}
          />
          <p className="text-sm text-muted-foreground">
            {editor.combineGoals
              ? t("goals.planningSettings.raidOrderCombinedHint")
              : t("goals.planningSettings.raidOrderByPriorityHint")}
          </p>
        </div>

        <SettingSwitch
          checked={editor.fewerRaids}
          hint={t("goals.planningSettings.fewerRaidsHint")}
          label={t("goals.planningSettings.fewerRaids")}
          onCheckedChange={(on) => change(() => editor.changeFewerRaids(on))}
          testId="planning-settings-fewer-raids"
        />
        <SettingSwitch
          checked={editor.raidableOnly}
          hint={t("goals.planningSettings.raidableOnlyHint")}
          label={t("goals.planningSettings.raidableOnly")}
          onCheckedChange={(on) => change(() => editor.changeRaidableOnly(on))}
          testId="planning-settings-raidable-only"
        />

        <RaidLocationsField
          excluded={editor.excludedLocations}
          onAllowAll={() => change(editor.allowAllLocations)}
          onAllowedChange={(cell, allowed) =>
            change(() => editor.changeLocationAllowed(cell, allowed))
          }
        />
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        {error ? (
          <p
            className="text-sm text-destructive max-md:basis-full md:mr-auto"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        <Button
          data-testid="planning-settings-done"
          onClick={() => onOpenChange(false)}
        >
          {t("goals.planningSettings.done")}
        </Button>
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  )
}

/** One on/off setting: its name and what it does, with the switch at the right. */
function SettingSwitch({
  label,
  hint,
  checked,
  onCheckedChange,
  testId,
}: {
  label: string
  hint: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  testId: string
}) {
  const id = useId()
  const hintId = useId()
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <p className="text-sm text-muted-foreground" id={hintId}>
          {hint}
        </p>
      </div>
      <Switch
        aria-describedby={hintId}
        checked={checked}
        data-testid={testId}
        id={id}
        onCheckedChange={onCheckedChange}
      />
    </div>
  )
}
