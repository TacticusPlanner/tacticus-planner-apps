import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { gameModeTokenIcon } from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"

import type {
  HreGuildRaidPoints,
  HreGuildRaidScoring,
  HreGuildRaidTier,
} from "@/entities/hre-mission"
import { useNumberFormat } from "@/shared/lib"
import { EntityIcon, RarityIcon } from "@/shared/ui"

import { useCurrentRaidRarity } from "../../model/use-current-raid-rarity"
import { useGuildRaidPoints } from "../../model/use-guild-raid-points"

const DEFAULT_RARITY: Rarity = "Legendary"

/** What one Guild Raid battle pays on a boss of the picked rarity: a row per damage range at the
 *  player's Power Level. */
export function GuildRaidPointsCard({
  scoring,
}: {
  scoring: HreGuildRaidScoring | null
}) {
  const points = useGuildRaidPoints(scoring)
  return points ? <PointsCard points={points} /> : null
}

/** Starts on the rarity of the guild's current boss, or Legendary while it isn't known. */
function PointsCard({ points }: { points: HreGuildRaidPoints }) {
  const { t } = useTranslation(["hre", "progression"])
  const numbers = useNumberFormat()
  const id = useId()
  const [picked, setPicked] = useState<Rarity | null>(null)
  const current = useCurrentRaidRarity()
  const shown = picked ?? current ?? DEFAULT_RARITY
  const boss =
    points.bosses.find(({ rarity }) => rarity === shown) ?? points.bosses.at(-1)
  if (!boss) return null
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
      <CardContent className="flex flex-col gap-3">
        <div className="space-y-1">
          <Label htmlFor={id}>{t("payoff.guildRaid.rarity")}</Label>
          <Select
            onValueChange={(value) => setPicked(value as Rarity)}
            value={boss.rarity}
          >
            <SelectTrigger
              className="w-full"
              data-testid="hre-guild-raid-rarity"
              id={id}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {points.bosses.map(({ rarity }) => (
                <SelectItem key={rarity} value={rarity}>
                  <span className="flex items-center gap-1.5">
                    <RarityIcon rarity={rarity} />
                    {t(`progression:rarities.${rarity}`)}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {boss.rarity === current && (
            <p className="text-xs text-muted-foreground">
              {t("payoff.guildRaid.current")}
            </p>
          )}
        </div>
        <Table className="text-sm">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-8 pl-0 text-xs font-medium text-muted-foreground">
                {t("payoff.guildRaid.damage")}
              </TableHead>
              <TableHead className="h-8 pr-0 text-right text-xs font-medium text-muted-foreground">
                {t("payoff.guildRaid.points")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {boss.tiers.map((tier) => (
              <TableRow
                data-testid={`hre-guild-raid-points-${tier.from}`}
                key={tier.from}
              >
                <TableHead
                  className="h-8 pl-0 font-normal tabular-nums"
                  scope="row"
                >
                  <DamageRange tier={tier} />
                </TableHead>
                <TableCell className="py-1.5 pr-0 text-right font-medium tabular-nums">
                  {numbers.format(tier.points)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function DamageRange({ tier: { from, to } }: { tier: HreGuildRaidTier }) {
  const { t } = useTranslation("hre")
  const numbers = useNumberFormat()
  if (to === null)
    return t("payoff.guildRaid.orMore", { from: numbers.format(from) })
  if (to === 0) return t("payoff.guildRaid.noDamage")
  return t("payoff.guildRaid.range", {
    from: numbers.format(from),
    to: numbers.format(to),
  })
}
