import { useTranslation } from "react-i18next"
import { factionIcon } from "@workspace/game-catalog"
import { cn } from "@workspace/ui/lib/utils"

import { allowedFactionsPreview } from "./allowed-factions-chip.model"
import { EntityIcon } from "./entity-icon"
import { HintTrigger } from "./hint-trigger"

/**
 * The factions a team may use (a campaign's, the chosen Incursions', a Survival event's) as one
 * read-only chip: the first few icons and "+N" (one icon on a phone), every faction named in the
 * hint, with `note` (another rule, such as "No Machines of War") under them (ui-style-guide rule 6).
 */
export function AllowedFactionsChip({
  factions,
  note,
  className,
  "data-testid": testId = "allowed-factions",
}: {
  factions: Iterable<string> | undefined
  /** A line under the factions in the hint, and in the chip's accessible name. */
  note?: string
  className?: string
  "data-testid"?: string
}) {
  const { t } = useTranslation(["common", "factions"])
  const set = new Set(factions ?? [])
  if (set.size === 0) return null
  const nameOf = (faction: string) =>
    t(`factions:${faction}`, { defaultValue: faction })
  const { all, shown, more } = allowedFactionsPreview(set, nameOf)
  // A phone keeps the chip in its row by showing one icon and counting the rest.
  const phone = allowedFactionsPreview(set, nameOf, 1)
  const heading = t("common:allowedFactions.label")
  const names = all.map((entry) => entry.name).join(", ")
  return (
    <HintTrigger
      className={cn(
        "h-8 shrink-0 gap-1.5 rounded-2xl border bg-muted/30 px-2.5 text-sm text-muted-foreground pointer-coarse:min-h-10",
        className
      )}
      data-testid={testId}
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
          {note === undefined ? null : <span>{note}</span>}
        </span>
      }
      label={
        note === undefined
          ? `${heading}: ${names}`
          : `${heading}: ${names}. ${note}`
      }
    >
      <span aria-hidden className="max-sm:hidden">
        {t("common:allowedFactions.short")}
      </span>
      <span aria-hidden className="flex items-center gap-0.5">
        {shown.map(({ faction }, index) => (
          <EntityIcon
            alt=""
            className={cn(index >= phone.shown.length && "max-sm:hidden")}
            key={faction}
            size="icon"
            src={factionIcon(faction)}
          />
        ))}
      </span>
      {more > 0 ? (
        <span aria-hidden className="tabular-nums max-sm:hidden">
          {t("common:allowedFactions.more", { count: more })}
        </span>
      ) : null}
      {phone.more > 0 ? (
        <span aria-hidden className="tabular-nums sm:hidden">
          {t("common:allowedFactions.more", { count: phone.more })}
        </span>
      ) : null}
    </HintTrigger>
  )
}
