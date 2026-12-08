import { useId, useMemo } from "react"
import { useTranslation } from "react-i18next"
import { Label } from "@workspace/ui/components/label"
import { Switch } from "@workspace/ui/components/switch"

import {
  EventUnitChip,
  UNIT_TILE_PARTS,
  UnitTileSettingsContext,
} from "@/entities/legendary-event"
import type {
  EventUnitChipData,
  UnitTilePart,
  UnitTileRelic,
  UnitTileSettings,
  UnitTileView,
} from "@/entities/legendary-event"
import { readyData } from "@/shared/lib"
import { useCatalogDataset } from "@/shared/local-data"

/** A Healer at Diamond 1 with a relic: one unit that shows every part a tile can show. */
const PREVIEW_UNIT: EventUnitChipData = {
  unitId: "adeptHospitaller",
  owned: true,
  rank: "Diamond1",
  progression: "Legendary:RedFiveStars",
  activeLevel: 35,
  passiveLevel: 35,
  supportTraits: ["Healer"],
  // Any id: the preview's lookup answers with the catalog's first relic.
  equipmentIds: ["preview"],
}

/** The first relic in the equipment catalog, for the preview (null without one); a module-level
 *  selector. */
function firstRelic(
  records: readonly ({ isRelic: boolean } & UnitTileRelic)[]
): UnitTileRelic | null {
  const relic = records.find((record) => record.isRelic)
  return relic ? { id: relic.id, rarity: relic.rarity } : null
}

/**
 * The Unit tiles settings (V1's "Unit tile view"): one switch per tile part, with a preview chip
 * drawn with the current choice. Each switch saves at once to the account. A tile keeps its
 * portrait or its name, so the last of the two can't be turned off.
 */
export function UnitTileSettingsSection({
  view,
  disabled,
  onChange,
}: {
  view: UnitTileView
  disabled: boolean
  onChange: (part: UnitTilePart, shown: boolean) => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const keepOneId = useId()
  // The dialog opens from the app header, outside the pages' tile settings, so the preview finds
  // its relic itself.
  const relic = readyData(useCatalogDataset("equipment", firstRelic)) ?? null
  const preview = useMemo<UnitTileSettings>(
    () => ({ view, relicOf: () => relic ?? undefined }),
    [view, relic]
  )
  const locked = (part: UnitTilePart) =>
    (part === "portrait" && !view.name) || (part === "name" && !view.portrait)
  return (
    <section
      aria-labelledby={`${keepOneId}-title`}
      className="flex flex-col gap-3"
      data-testid="legendary-event-settings-unit-tiles"
    >
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-semibold" id={`${keepOneId}-title`}>
          {t("settings.unitTiles.title")}
        </h3>
        <p className="text-xs text-muted-foreground">
          {t("settings.unitTiles.description")}
        </p>
      </div>
      <div
        aria-label={t("settings.unitTiles.preview")}
        className="@container flex rounded-xl border bg-muted/40 p-3"
        data-testid="legendary-event-settings-unit-tiles-preview"
        role="group"
      >
        <UnitTileSettingsContext.Provider value={preview}>
          {/* Sized to its content: the box has the room, so the name isn't cut (LE audit 3, D3). */}
          <EventUnitChip className="max-w-none" unit={PREVIEW_UNIT} />
        </UnitTileSettingsContext.Provider>
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {UNIT_TILE_PARTS.map((part) => (
          <PartSwitch
            checked={view[part]}
            describedBy={locked(part) ? keepOneId : undefined}
            disabled={disabled || locked(part)}
            key={part}
            label={t(`settings.unitTiles.parts.${part}`)}
            onChange={(shown) => onChange(part, shown)}
            part={part}
          />
        ))}
      </ul>
      <p className="text-xs text-muted-foreground" id={keepOneId}>
        {t("settings.unitTiles.keepOne")}
      </p>
    </section>
  )
}

function PartSwitch({
  part,
  label,
  checked,
  disabled,
  describedBy,
  onChange,
}: {
  part: UnitTilePart
  label: string
  checked: boolean
  disabled: boolean
  describedBy: string | undefined
  onChange: (shown: boolean) => void
}) {
  const id = useId()
  return (
    <li className="flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 py-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Switch
        aria-describedby={describedBy}
        checked={checked}
        data-part={part}
        data-testid="legendary-event-settings-unit-tile-part"
        disabled={disabled}
        id={id}
        onCheckedChange={onChange}
      />
    </li>
  )
}
