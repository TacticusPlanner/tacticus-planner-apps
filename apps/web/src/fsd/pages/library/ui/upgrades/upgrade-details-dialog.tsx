import { useTranslation } from "react-i18next"
import type { BattleId, UpgradeId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"

import type {
  UpgradesById,
  UpgradeWithFarmLocations,
} from "@/entities/rank-lookup"
import { numberFormat } from "@/shared/lib"
import type { Battle } from "@/shared/lib"
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  UpgradeIcon,
} from "@/shared/ui"
import {
  FarmSpots,
  RecipeList,
  UpgradeUsedBySection,
  recipeTree,
} from "@/widgets/upgrade-material"

type DetailsProps = {
  upgrade: UpgradeWithFarmLocations | undefined
  upgradesById: UpgradesById | undefined
  battlesById: ReadonlyMap<BattleId, Battle> | undefined
  battles: { status: "loading" | "ready" | "error"; retry: () => void }
  name: (id: UpgradeId, fallback: string) => string
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus?: (event: Event) => void
}

/**
 * A material's Library details (kept in `?material=`): its recipe as a tree, where to farm a basic
 * one, and the characters whose rank-ups use it, the same pieces as My game › Inventory's details
 * without what the player holds.
 */
export function UpgradeDetailsDialog(props: DetailsProps) {
  const { upgrade, onOpenChange, onCloseAutoFocus } = props
  return (
    <ResponsiveDialog
      data-testid="library-upgrade-details"
      onCloseAutoFocus={onCloseAutoFocus}
      onOpenChange={onOpenChange}
      open={upgrade !== undefined}
      width="form"
    >
      {upgrade ? <DetailsContent {...props} upgrade={upgrade} /> : null}
    </ResponsiveDialog>
  )
}

function DetailsContent({
  upgrade,
  upgradesById,
  battlesById,
  battles,
  name,
  onOpenChange,
}: DetailsProps & { upgrade: UpgradeWithFarmLocations }) {
  const { t, i18n } = useTranslation(["inventory", "progression"])
  const format = (value: number) => numberFormat(i18n.language).format(value)
  const recipe = upgradesById ? recipeTree(upgrade.id, null, upgradesById) : []
  return (
    <>
      <ResponsiveDialogHeader className="flex-row items-center gap-3">
        <UpgradeIcon
          crafted={upgrade.crafted}
          id={upgrade.id}
          rarity={upgrade.rarity}
          size="icon-2xl"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <ResponsiveDialogTitle>
            {name(upgrade.id, upgrade.label)}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            {t("upgrades.details.description", {
              rarity: t(`progression:rarities.${upgrade.rarity}`, {
                defaultValue: upgrade.rarity,
              }),
              stat: t(`upgrades.stats.${upgrade.stat}`, {
                defaultValue: upgrade.stat,
              }),
              kind: t(
                `upgrades.toolbar.kinds.${upgrade.crafted ? "crafted" : "basic"}`
              ),
            })}
          </ResponsiveDialogDescription>
        </div>
      </ResponsiveDialogHeader>
      <ResponsiveDialogBody className="gap-5">
        {recipe.length > 0 ? (
          <section
            className="flex flex-col gap-2"
            data-testid="library-upgrade-recipe"
          >
            <h3 className="text-sm font-semibold">
              {t("upgrades.details.recipe")}
            </h3>
            <RecipeList
              describe={(id) => {
                const part = upgradesById?.get(id)
                return {
                  name: name(id, part?.label ?? id),
                  rarity: part?.rarity,
                  crafted: part?.crafted,
                }
              }}
              format={format}
              nodes={recipe}
            />
          </section>
        ) : null}
        {upgrade.crafted ? null : (
          <FarmSpots
            battles={battles}
            battlesById={battlesById}
            farmLocations={upgrade.farmLocations}
          />
        )}
        <UpgradeUsedBySection materialId={upgrade.id} />
      </ResponsiveDialogBody>
      <ResponsiveDialogFooter>
        <Button onClick={() => onOpenChange(false)} variant="outline">
          {t("upgrades.details.close")}
        </Button>
      </ResponsiveDialogFooter>
    </>
  )
}
