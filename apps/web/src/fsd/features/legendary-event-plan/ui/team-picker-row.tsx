import { useTranslation } from "react-i18next"
import { Check, Eye } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { UnitGoalBadge } from "@/entities/goal"
import { EventUnitChip } from "@/entities/legendary-event"
import type { EventUnitChipData } from "@/entities/legendary-event"

import { TeamPickerTileMarkers } from "./team-picker-tile-markers"

/**
 * One unit of the team editor's list (create team B, feedback Dec 10): a checkbox row holding the
 * unit as the board shows it (`EventUnitChip`'s pick layout, so it follows the LE unit tile view),
 * its goal badge, its horde-mode tier and a check mark when it is in the team. A tap toggles the
 * unit; while the editor picks a reserve, it sets or clears the reserve instead. A member is
 * outlined in the primary colour; the reserve is dashed and says so. A unit that misses a selected
 * objective is dimmed, with an accessible "does not satisfy" description.
 */
export function TeamPickerRow({
  unitId,
  name,
  chip,
  isMember,
  isReserve,
  pickingReserve,
  dimmed,
  missing,
  missingId,
  locked,
  previewed,
  tier,
  goalLines,
  onToggle,
}: {
  unitId: string
  name: string
  chip: EventUnitChipData
  isMember: boolean
  isReserve: boolean
  /** The editor is picking a reserve: the row is checked when it is the reserve. */
  pickingReserve: boolean
  dimmed: boolean
  /** The selected objectives the unit misses, for the dimmed row's description. */
  missing: readonly string[]
  missingId: string
  locked: boolean
  previewed: boolean
  tier: string | null
  goalLines: readonly string[]
  onToggle: () => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const checked = pickingReserve ? isReserve : isMember
  return (
    <li
      className={cn(
        "min-w-0",
        // Fade the whole row so not-matching units recede; hover and focus bring it back.
        dimmed &&
          !isMember &&
          !isReserve &&
          "opacity-45 transition-opacity focus-within:opacity-100 hover:opacity-100"
      )}
      data-dimmed={dimmed ? "true" : undefined}
      data-locked={locked ? "true" : undefined}
      data-preview={previewed ? "true" : undefined}
      data-reserve={isReserve ? "true" : undefined}
      data-selected={isMember ? "true" : undefined}
      data-testid="team-picker-tile"
      data-unit={unitId}
    >
      <Pressable
        aria-checked={checked}
        aria-describedby={dimmed ? missingId : undefined}
        aria-label={isReserve ? `${name} · ${t("teams.reserve")}` : name}
        className={cn(
          "flex min-h-13 w-full min-w-0 items-center gap-2 rounded-md border p-1 pr-2 text-left md:min-h-12",
          isMember && "border-primary bg-primary/10",
          isReserve && "border-dashed border-primary bg-primary/5",
          !isMember && !isReserve && "border-transparent bg-card"
        )}
        data-testid="team-picker-toggle"
        onClick={onToggle}
        // Picking several units, so each row is a checkbox (ui-style-guide rule 3).
        role="checkbox"
      >
        {dimmed ? (
          <span className="sr-only" id={missingId}>
            {t("teams.picker.doesNotSatisfy", {
              objectives: missing.join(", "),
            })}
          </span>
        ) : null}
        <span className="min-w-0 flex-1">
          <EventUnitChip pick unit={chip} />
        </span>
        {goalLines.length > 0 ? (
          <UnitGoalBadge
            className="size-4 shrink-0"
            label={t("goalBadge.label")}
            lines={goalLines}
            tooltip={false}
          />
        ) : null}
        {previewed ? (
          <Eye
            aria-label={t("goalsPreview.marker")}
            className="size-icon-sm shrink-0 text-primary"
            data-testid="team-picker-preview-marker"
          />
        ) : null}
        {/* The chip already shows Healer and Mechanic (when the tile view does): only the tier. */}
        <TeamPickerTileMarkers tier={tier} traits={[]} />
        {isReserve ? (
          <span className="shrink-0 text-xs text-muted-foreground">
            {t("teams.reserve")}
          </span>
        ) : null}
        <span
          aria-hidden="true"
          className={cn(
            "flex size-icon shrink-0 items-center justify-center rounded-full border",
            checked
              ? "border-primary bg-primary text-primary-foreground"
              : "border-muted-foreground/50"
          )}
          data-testid="team-picker-check"
        >
          {checked ? <Check className="size-icon-xs" /> : null}
        </span>
      </Pressable>
    </li>
  )
}
