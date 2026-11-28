import { useTranslation } from "react-i18next"
import type { Rarity } from "@workspace/game-domain"
import { cn } from "@workspace/ui/lib/utils"

import { TeamUnitPortrait } from "@/entities/team"
import type { TeamRoster } from "@/entities/team"
import { useUnitName } from "@/shared/unit-name"

import { cappedView } from "../../model/capped-view"
import type { Selection } from "../../model/offense"

/** The picked units in the selection bar, at the defenders' cap. How they sit against the cap is
 *  in the bar's cap chips (`CapChips`), not on each portrait. `overlap` stacks them in one short
 *  row, for the phone's bar. */
export function StagedTeam({
  selection,
  roster,
  cap,
  overlap = false,
}: {
  selection: Selection
  roster: TeamRoster | null
  cap: Rarity | undefined
  overlap?: boolean
}) {
  const { t } = useTranslation("guildWar")
  const unitName = useUnitName()
  return (
    <ul
      aria-label={t("staged.label")}
      className={cn(
        "flex items-center",
        overlap ? "-space-x-5" : "flex-wrap gap-1.5"
      )}
      data-testid="guild-war-staged"
    >
      {[...selection].map(([id, kind]) => (
        <li
          aria-label={unitName(kind === "mow" ? "Mow" : "Character", id)}
          data-testid="guild-war-staged-unit"
          data-unit={id}
          key={id}
        >
          <TeamUnitPortrait
            className={cn(overlap && "rounded-full ring-2 ring-card")}
            size="portrait-sm"
            unit={cappedView(kind, id, roster, cap)}
          />
        </li>
      ))}
    </ul>
  )
}
