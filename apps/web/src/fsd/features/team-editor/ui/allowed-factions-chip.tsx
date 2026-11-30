import { useTranslation } from "react-i18next"
import { factionIcon } from "@workspace/game-catalog"

import { EntityIcon, HintTrigger } from "@/shared/ui"

import { allowedFactionsPreview } from "../model/allowed-factions-preview"

/**
 * The factions a team may use (its campaign, Incursions or Survival event), beside the picker's
 * search: the first few icons and "+N", all of them named in the hint. Read-only; the picker
 * already lists only these factions.
 */
export function AllowedFactionsChip({
  factions,
}: {
  factions: ReadonlySet<string> | undefined
}) {
  const { t } = useTranslation(["teams", "factions"])
  if (!factions || factions.size === 0) return null
  const { all, shown, more } = allowedFactionsPreview(factions, (faction) =>
    t(`factions:${faction}`, { defaultValue: faction })
  )
  const heading = t("picker.allowed")
  return (
    <HintTrigger
      className="h-8 shrink-0 gap-1.5 rounded-2xl border bg-muted/30 px-2.5 text-sm text-muted-foreground pointer-coarse:min-h-10"
      data-testid="team-allowed-factions"
      hint={
        <span className="grid gap-1.5">
          <span className="font-medium">{heading}</span>
          <ul className="grid gap-1">
            {all.map(({ faction, name }) => (
              <li
                className="flex items-center gap-2"
                data-faction={faction}
                key={faction}
              >
                <EntityIcon alt="" size="icon-md" src={factionIcon(faction)} />
                {name}
              </li>
            ))}
          </ul>
        </span>
      }
      label={`${heading}: ${all.map((entry) => entry.name).join(", ")}`}
    >
      <span aria-hidden className="max-sm:hidden">
        {t("picker.allowedShort")}
      </span>
      <span aria-hidden className="flex items-center gap-0.5">
        {shown.map(({ faction }) => (
          <EntityIcon
            alt=""
            key={faction}
            size="icon"
            src={factionIcon(faction)}
          />
        ))}
      </span>
      {more > 0 ? (
        <span aria-hidden className="tabular-nums">
          {t("picker.allowedMore", { count: more })}
        </span>
      ) : null}
    </HintTrigger>
  )
}
