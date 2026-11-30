import { ExternalLink, Zap } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { BattleId } from "@workspace/game-domain"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { Pressable } from "@workspace/ui/components/pressable"

import { useNumberFormat } from "@/shared/lib"

import { cheaperThanEliteKey } from "../model/cheaper-than-elite"
import type { CheaperThanElite } from "../model/cheaper-than-elite"
import { useMaterialDetailsSource } from "../model/material-details-context"

/** The wiki's table of average energy per drop by campaign type (Normal, Mirror, Extremis, Elite). */
const ENERGY_PER_DROP_WIKI_URL =
  "https://tacticus.wiki.gg/wiki/HDTW_DropRate#Average_Energy_Per_Drop"

/**
 * Says why Raids picks a non-Elite node while an Elite node for the same drop is unlocked: it costs
 * less energy per item (UserJot REQ-206). Reads the surrounding page's plan run; renders nothing
 * outside one, or when no raidable Elite node drops the item for less.
 */
export function CheaperThanEliteBadge({
  battleId,
  resourceId,
}: {
  battleId: BattleId
  resourceId: string
}) {
  const cheaper = useMaterialDetailsSource()?.raids.cheaperThanElite?.get(
    cheaperThanEliteKey(battleId, resourceId)
  )
  return cheaper ? (
    <CheaperThanEliteHint battleId={battleId} cheaper={cheaper} />
  ) : null
}

function CheaperThanEliteHint({
  battleId,
  cheaper,
}: {
  battleId: BattleId
  cheaper: CheaperThanElite
}) {
  const { t } = useTranslation("dailies")
  const number = useNumberFormat({ maximumFractionDigits: 1 })
  const label = t("cheaperThanElite.badge")
  // A popover rather than a tooltip on every device, so the wiki link in it can be clicked.
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Pressable
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-sm text-left text-xs text-muted-foreground"
          data-testid={`cheaper-than-elite-${battleId}`}
        >
          <Zap aria-hidden className="size-icon-sm" />
          <span>{label}</span>
        </Pressable>
      </PopoverTrigger>
      <PopoverContent className="grid w-72 gap-2 text-sm">
        <p>
          {t("cheaperThanElite.help", {
            energy: number.format(cheaper.energyPerItem),
            elite: number.format(cheaper.eliteEnergyPerItem),
          })}
        </p>
        <a
          className="inline-flex items-center gap-1 self-start text-xs font-semibold text-primary underline-offset-2 hover:underline"
          data-testid="cheaper-than-elite-wiki-link"
          href={ENERGY_PER_DROP_WIKI_URL}
          rel="noopener noreferrer"
          target="_blank"
        >
          {t("cheaperThanElite.wikiLink")}
          <ExternalLink aria-hidden className="size-icon-sm" />
        </a>
      </PopoverContent>
    </Popover>
  )
}
