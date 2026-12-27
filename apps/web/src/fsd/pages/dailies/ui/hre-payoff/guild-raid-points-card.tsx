import { useTranslation } from "react-i18next"
import { gameModeTokenIcon } from "@workspace/game-catalog"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"

import type { HreGuildRaidScoring } from "@/entities/hre-mission"
import { useNumberFormat } from "@/shared/lib"
import { EntityIcon, RarityIcon } from "@/shared/ui"

import { useGuildRaidPoints } from "../../model/use-guild-raid-points"

/** What one Guild Raid battle pays: a row per damage limit at the player's Power Level, a column per
 *  boss rarity. */
export function GuildRaidPointsCard({
  scoring,
}: {
  scoring: HreGuildRaidScoring | null
}) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  const points = useGuildRaidPoints(scoring)
  if (!points) return null
  return (
    <Card data-testid="hre-guild-raid-points">
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          <EntityIcon alt="" size="icon" src={gameModeTokenIcon("guildRaid")} />
          {t("payoff.guildRaid.title")}
        </CardTitle>
        <CardDescription>
          {t("payoff.guildRaid.description", {
            level: numbers.format(points.powerLevel),
          })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table className="text-sm">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-8 pl-0 text-xs font-medium text-muted-foreground">
                {t("payoff.guildRaid.damage")}
              </TableHead>
              {points.rarities.map((rarity) => (
                <TableHead className="h-8 px-1 last:pr-0" key={rarity}>
                  <RarityIcon className="ml-auto" rarity={rarity} />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {points.tiers.map((tier) => (
              <TableRow
                data-testid={`hre-guild-raid-points-${tier.damage}`}
                key={tier.damage}
              >
                <TableHead
                  className="h-8 pl-0 font-medium tabular-nums"
                  scope="row"
                >
                  {numbers.format(tier.damage)}
                </TableHead>
                {tier.points.map((value, index) => (
                  <TableCell
                    className="px-1 py-1.5 text-right tabular-nums last:pr-0"
                    key={points.rarities[index]}
                  >
                    {value === null ? "–" : numbers.format(value)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
