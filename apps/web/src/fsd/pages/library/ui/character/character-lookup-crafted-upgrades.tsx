import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { Card, CardContent } from "@workspace/ui/components/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"

import { useNumberFormat } from "@/shared/lib"
import {
  EntityIcon,
  HintTrigger,
  RarityIcon,
  UpgradeIcon,
  energyIconUrl,
} from "@/shared/ui"

import type { CraftedUpgradeViewModel } from "../../model/character/character-lookup-results.view-model"

/** "Crafted upgrades needed": each crafted upgrade the range's slots take, how many, and the energy
 *  to farm its parts. A table on desktop, cards on a phone. */
export function CraftedUpgradesSection({
  craftedUpgrades,
  isMobile,
  showOwned,
}: {
  craftedUpgrades: CraftedUpgradeViewModel[]
  isMobile: boolean
  showOwned: boolean
}) {
  const { t } = useTranslation()
  if (craftedUpgrades.length === 0) return null
  return (
    <section
      className="flex flex-col gap-3"
      data-testid="lookup-crafted-upgrades"
    >
      <h2 className="flex items-center gap-1 text-lg font-semibold">
        {t("unitLookup.craftedUpgrades")}
        <HintTrigger label={t("unitLookup.craftEnergyHint")}>
          <Info aria-hidden className="size-icon-sm text-muted-foreground" />
        </HintTrigger>
      </h2>
      {isMobile ? (
        <CraftedUpgradesCards
          craftedUpgrades={craftedUpgrades}
          showOwned={showOwned}
        />
      ) : (
        <CraftedUpgradesTable
          craftedUpgrades={craftedUpgrades}
          showOwned={showOwned}
        />
      )}
    </section>
  )
}

/** An energy amount, "+" when a part no battle drops is left out, "–" when none is farmable. */
function Energy({
  value,
  partial,
}: {
  value: number | null
  partial: boolean
}) {
  const { t } = useTranslation()
  const numbers = useNumberFormat({ maximumFractionDigits: 0 })
  if (value === null) {
    return (
      <span aria-label={t("unitLookup.craftEnergyNone")}>
        <span aria-hidden>–</span>
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <EntityIcon alt="" size="icon" src={energyIconUrl} />
      {partial
        ? t("unitLookup.craftEnergyPartial", {
            energy: numbers.format(value),
          })
        : numbers.format(value)}
    </span>
  )
}

function UpgradeName({ upgrade }: { upgrade: CraftedUpgradeViewModel }) {
  return (
    <Link
      className="rounded-sm font-medium underline-offset-2 hover:underline"
      to={upgrade.href}
    >
      {upgrade.label}
    </Link>
  )
}

function CraftedUpgradesTable({
  craftedUpgrades,
  showOwned,
}: {
  craftedUpgrades: CraftedUpgradeViewModel[]
  showOwned: boolean
}) {
  const { t } = useTranslation()
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">
              {t("unitLookup.baseUpgrade")}
            </TableHead>
            <TableHead>{t("unitLookup.name")}</TableHead>
            <TableHead className="w-20 text-right">
              {t("unitLookup.count")}
            </TableHead>
            {showOwned ? (
              <>
                <TableHead className="w-20 text-right">
                  {t("unitLookup.owned")}
                </TableHead>
                <TableHead className="w-20 text-right">
                  {t("unitLookup.missing")}
                </TableHead>
              </>
            ) : null}
            <TableHead className="w-28">{t("unitLookup.rarity")}</TableHead>
            <TableHead className="w-32 text-right">
              {t("unitLookup.energyEach")}
            </TableHead>
            <TableHead className="w-32 text-right">
              {t("unitLookup.energyTotal")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {craftedUpgrades.map((upgrade) => (
            <TableRow key={upgrade.id}>
              <TableCell>
                <UpgradeIcon
                  crafted
                  id={upgrade.id}
                  rarity={upgrade.rarity}
                  size="icon-2xl"
                />
              </TableCell>
              <TableCell>
                <UpgradeName upgrade={upgrade} />
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {upgrade.count}
              </TableCell>
              {showOwned ? (
                <>
                  <TableCell className="text-right tabular-nums">
                    {upgrade.owned}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {upgrade.missing}
                  </TableCell>
                </>
              ) : null}
              <TableCell>
                <RarityIcon rarity={upgrade.rarity} />
              </TableCell>
              <TableCell className="text-right">
                <Energy
                  partial={upgrade.energyPartial}
                  value={upgrade.energyEach}
                />
              </TableCell>
              <TableCell className="text-right">
                <Energy
                  partial={upgrade.energyPartial}
                  value={upgrade.energyTotal}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function CraftedUpgradesCards({
  craftedUpgrades,
  showOwned,
}: {
  craftedUpgrades: CraftedUpgradeViewModel[]
  showOwned: boolean
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-2">
      {craftedUpgrades.map((upgrade) => (
        <Card className="gap-2 py-3" key={upgrade.id}>
          <CardContent className="flex flex-col gap-2 px-3">
            <div className="flex items-center gap-3">
              <UpgradeIcon
                crafted
                id={upgrade.id}
                rarity={upgrade.rarity}
                size="icon-2xl"
              />
              <div className="flex min-w-0 flex-1 flex-col items-start">
                <UpgradeName upgrade={upgrade} />
                <RarityIcon rarity={upgrade.rarity} size="icon-lg" />
              </div>
              <span className="text-lg font-semibold tabular-nums">
                ×{upgrade.count}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {showOwned ? (
                <>
                  <span>
                    {t("unitLookup.owned")}:{" "}
                    <span className="font-medium text-foreground tabular-nums">
                      {upgrade.owned}
                    </span>
                  </span>
                  <span>
                    {t("unitLookup.missing")}:{" "}
                    <span className="font-medium text-foreground tabular-nums">
                      {upgrade.missing}
                    </span>
                  </span>
                </>
              ) : null}
              <span className="inline-flex items-center gap-1">
                {t("unitLookup.energyEach")}:{" "}
                <span className="font-medium text-foreground">
                  <Energy
                    partial={upgrade.energyPartial}
                    value={upgrade.energyEach}
                  />
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                {t("unitLookup.energyTotal")}:{" "}
                <span className="font-medium text-foreground">
                  <Energy
                    partial={upgrade.energyPartial}
                    value={upgrade.energyTotal}
                  />
                </span>
              </span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
