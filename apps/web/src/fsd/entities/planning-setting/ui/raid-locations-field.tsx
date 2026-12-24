import { useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { shardIcon } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"

import { RAIDS_CAMPAIGN_TYPES } from "@/shared/lib"
import {
  campaignTypeIcons,
  CollapsibleSection,
  EntityIcon,
  HintTrigger,
  RarityIcon,
} from "@/shared/ui"

import { isLocationAllowed, RAID_MATERIALS } from "../model/raid-location-rules"
import type { RaidLocation, RaidMaterial } from "../model/raid-location-rules"

/**
 * Which campaign battles plans may use, per upgrade rarity and for shards (V1's Custom locations
 * matrix). Everything is allowed until a box is cleared. Closed by default, its summary saying how
 * many boxes are cleared.
 */
export function RaidLocationsField({
  excluded,
  onAllowedChange,
  onAllowAll,
}: {
  excluded: readonly RaidLocation[]
  onAllowedChange: (cell: RaidLocation, allowed: boolean) => void
  onAllowAll: () => void
}) {
  const { t } = useTranslation(["common", "progression"])
  const [open, setOpen] = useState(false)
  const firstCellRef = useRef<HTMLButtonElement>(null)
  const materialName = (material: RaidMaterial) =>
    material === "Shard"
      ? t("goals.planningSettings.shards")
      : t(`progression:rarities.${material}`)

  return (
    <CollapsibleSection
      headingLevel="h3"
      onOpenChange={setOpen}
      open={open}
      summary={
        excluded.length === 0
          ? t("goals.planningSettings.locationsAll")
          : t("goals.planningSettings.locationsLeftOut", {
              count: excluded.length,
            })
      }
      summaryTestId="planning-settings-locations-summary"
      testId="planning-settings-locations"
      title={t("goals.planningSettings.locations")}
      toggleTestId="planning-settings-locations-toggle"
    >
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          {t("goals.planningSettings.locationsHint")}
        </p>
        <table className="w-full table-fixed">
          <thead>
            <tr>
              <th className="w-7" />
              {RAIDS_CAMPAIGN_TYPES.map((type) => (
                <th
                  className="pb-2 align-bottom text-xs font-normal text-muted-foreground"
                  key={type}
                  scope="col"
                >
                  <span className="flex flex-col items-center gap-1">
                    <EntityIcon
                      alt=""
                      size="icon"
                      src={campaignTypeIcons[type]}
                    />
                    {/* Upright on a phone: six names don't fit side by side in every language. */}
                    <span className="max-sm:rotate-180 max-sm:[writing-mode:vertical-rl]">
                      {t(`goals.planningSettings.campaignTypes.${type}`)}
                    </span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {RAID_MATERIALS.map((material) => (
              <tr key={material}>
                <th scope="row">
                  {material === "Shard" ? (
                    <HintTrigger label={materialName(material)} touchTarget>
                      <EntityIcon
                        alt=""
                        size="icon"
                        src={shardIcon("Regular")}
                      />
                    </HintTrigger>
                  ) : (
                    <RarityIcon rarity={material} />
                  )}
                </th>
                {RAIDS_CAMPAIGN_TYPES.map((campaignType) => {
                  const cell = { material, campaignType }
                  return (
                    <td key={campaignType}>
                      <div className="flex h-9 items-center justify-center pointer-coarse:h-11">
                        <Checkbox
                          aria-label={t(
                            "goals.planningSettings.locationsCell",
                            {
                              material: materialName(material),
                              type: t(
                                `goals.planningSettings.campaignTypes.${campaignType}`
                              ),
                            }
                          )}
                          checked={isLocationAllowed(excluded, cell)}
                          data-testid={`planning-settings-location-${material}-${campaignType}`}
                          onCheckedChange={(checked) =>
                            onAllowedChange(cell, checked === true)
                          }
                          ref={
                            material === RAID_MATERIALS[0] &&
                            campaignType === RAIDS_CAMPAIGN_TYPES[0]
                              ? firstCellRef
                              : undefined
                          }
                        />
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {excluded.length > 0 ? (
          <Button
            data-testid="planning-settings-locations-reset"
            onClick={() => {
              onAllowAll()
              // The button goes away with the last cleared box.
              firstCellRef.current?.focus()
            }}
            size="sm"
            variant="outline"
          >
            {t("goals.planningSettings.locationsReset")}
          </Button>
        ) : null}
      </div>
    </CollapsibleSection>
  )
}
