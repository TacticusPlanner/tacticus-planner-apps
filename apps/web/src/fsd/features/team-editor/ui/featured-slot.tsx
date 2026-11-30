import { useTranslation } from "react-i18next"
import { Lock } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"

import { TeamUnitPortrait } from "@/entities/team"
import type { TeamRoster } from "@/entities/team"
import type { Rarity } from "@workspace/game-domain"
import { HintTrigger, TruncatedText } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import { cappedView } from "../model/capped-view"
import type { LineupFeatured } from "../model/lineup-unit"

/**
 * The featured hero's fixed first slot in a lineup: its portrait and name with a lock, and no remove
 * or Core/Flex switch, since it always fights and is not part of the team. The slot is a hint
 * trigger, so its tooltip (a popover on touch) says why and gives the event's caps. `band` is the
 * desktop band's tile; `row` is the phone list's row.
 */
export function FeaturedSlot({
  featured,
  roster,
  rarityCap,
  variant,
}: {
  featured: LineupFeatured
  roster: TeamRoster | null
  rarityCap: Rarity
  variant: "band" | "row"
}) {
  const { t } = useTranslation("teams")
  const unitName = useUnitName()
  const name = unitName("Character", featured.unitId)
  const view = cappedView("character", featured.unitId, roster, rarityCap)
  const band = variant === "band"
  return (
    <li
      className={cn(
        "flex shrink-0 rounded-lg border border-primary/60 bg-primary/10",
        band ? "w-28" : "min-w-0"
      )}
      data-testid="team-lineup-featured"
      data-unit={featured.unitId}
    >
      <HintTrigger
        className={cn(
          "relative w-full gap-1 p-1.5",
          band ? "flex-col justify-start text-center" : "flex-row"
        )}
        hint={featured.hint}
        label={`${t("lineup.featured")}: ${name}. ${featured.hint}`}
      >
        <TeamUnitPortrait unit={view} />
        <span
          className={cn(
            "flex min-w-0 flex-col",
            band ? "w-full items-center" : "flex-1"
          )}
        >
          <TruncatedText className="w-full text-xs font-medium">
            {name}
          </TruncatedText>
          <span className="text-xs text-muted-foreground">
            {t("lineup.featured")}
          </span>
        </span>
        <Lock
          aria-hidden="true"
          className={cn(
            "size-icon-xs text-muted-foreground",
            band ? "absolute top-1.5 right-1.5" : "mx-2 shrink-0"
          )}
        />
      </HintTrigger>
    </li>
  )
}
