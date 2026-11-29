import { useTranslation } from "react-i18next"
import { characterIcon, mowIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"
import { Lock } from "lucide-react"

import { EntityIcon, HintTrigger } from "@/shared/ui"

import type { GuildRaidHitUnit } from "../api/guild-raid-performance.api"

type StripSize = "icon" | "icon-md" | "icon-lg"

/**
 * A hit's team: its heroes in slot order (round), then its Machine of War (square), each named on hover.
 * `null` units mean the API hid the team (fewer than 3 players used it); an empty list means the hit
 * carried no team.
 */
export function TeamStrip({
  units,
  size = "icon-md",
  className,
}: {
  units: readonly GuildRaidHitUnit[] | null | undefined
  size?: StripSize
  className?: string
}) {
  const { t } = useTranslation(["guildPerformance", "characters", "mows"])

  if (units == null) return <LockedTeam className={className} />
  if (units.length === 0) {
    return (
      <span className={cn("text-xs text-muted-foreground", className)}>
        {t("guildPerformance:team.none")}
      </span>
    )
  }

  const heroes = units
    .filter((unit) => unit.kind === "hero")
    .toSorted((a, b) => a.position - b.position)
  const machine = units.find((unit) => unit.kind === "machineOfWar")
  const names = [
    ...heroes.map((unit) =>
      t(`characters:${unit.unitId}`, { defaultValue: unit.unitId })
    ),
    ...(machine
      ? [t(`mows:${machine.unitId}`, { defaultValue: machine.unitId })]
      : []),
  ]

  return (
    <span
      aria-label={names.join(", ")}
      className={cn("inline-flex items-center gap-0.5", className)}
      role="img"
    >
      {heroes.map((unit, index) => (
        <UnitIcon
          key={`${unit.unitId}-${unit.position}`}
          name={names[index] ?? unit.unitId}
          size={size}
          src={characterIcon(unit.unitId as UnitId)}
        />
      ))}
      {machine ? (
        <UnitIcon
          name={names.at(-1) ?? machine.unitId}
          size={size}
          square
          src={mowIcon(machine.unitId as UnitId)}
        />
      ) : null}
    </span>
  )
}

function UnitIcon({
  name,
  src,
  size,
  square = false,
}: {
  name: string
  src: string | undefined
  size: StripSize
  square?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">
          <EntityIcon
            alt=""
            className={cn("bg-muted", square ? "rounded-sm" : "rounded-full")}
            fallback={name}
            size={size}
            src={src}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  )
}

/** A dashed "Team hidden" pill whose hint says why (a team fewer than 3 players used). */
function LockedTeam({ className }: { className?: string }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <HintTrigger
      className={cn(
        "gap-1 rounded-full border border-dashed border-border px-2 py-0.5 text-xs text-muted-foreground",
        className
      )}
      hint={t("team.hiddenReason")}
      label={t("team.hiddenReason")}
    >
      <Lock aria-hidden className="size-icon-xs" />
      {t("team.hidden")}
    </HintTrigger>
  )
}
