import { useId } from "react"
import { useTranslation } from "react-i18next"
import { ToggleGroup } from "@workspace/ui/components/toggle-group"

import { EntityIcon, HintedToggleGroupItem } from "@/shared/ui"

import { usedComps } from "../../model/readiness-view"
import type { ReadinessRowView } from "../../model/readiness-view"
import { useRaidComps } from "../../model/use-raid-comps"

/**
 * "Who has used": a round button per raid comp somebody in the roster has fielded. One at a time narrows the roster;
 * pressing it again clears it. On a phone the row scrolls sideways within itself.
 */
export function CompFilter({
  rows,
  picked,
  onPick,
}: {
  rows: readonly ReadinessRowView[]
  picked: string | null
  onPick: (comp: string | null) => void
}) {
  const { t } = useTranslation("guildPerformance")
  const { ids, comp } = useRaidComps()
  const labelId = useId()
  const comps = usedComps(rows, ids)
  if (comps.length === 0) return null
  return (
    <div className="flex min-w-0 flex-col gap-1" data-testid="overview-comps">
      <span className="text-sm font-medium" id={labelId}>
        {t("overview.comps.label")}
      </span>
      <div className="min-w-0 max-md:-mx-1 max-md:overflow-x-auto max-md:p-1">
        <ToggleGroup
          aria-labelledby={labelId}
          className="md:flex-wrap"
          onValueChange={(value) => onPick(value === "" ? null : value)}
          spacing={2}
          type="single"
          value={picked ?? ""}
        >
          {comps.map((id) => {
            const { name, portrait } = comp(id)
            return (
              <HintedToggleGroupItem
                aria-label={name}
                className="size-12 rounded-full border-2 border-transparent p-0.5 data-[state=on]:border-primary data-[state=on]:bg-primary/10"
                hint={name}
                key={id}
                value={id}
              >
                {portrait ? (
                  <EntityIcon
                    alt=""
                    className="rounded-full"
                    size="portrait-sm"
                    src={portrait}
                  />
                ) : (
                  <span className="text-xs">{name}</span>
                )}
              </HintedToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </div>
      <span className="text-xs text-muted-foreground">
        {t("overview.comps.hint")}
      </span>
    </div>
  )
}
