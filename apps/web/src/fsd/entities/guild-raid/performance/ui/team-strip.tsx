import { useEffect, useRef, useState } from "react"
import type { PointerEvent as ReactPointerEvent } from "react"
import { useTranslation } from "react-i18next"
import { characterIcon, mowIcon } from "@workspace/game-catalog"
import type { UnitId } from "@workspace/game-domain"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"
import { Lock } from "lucide-react"

import { EntityIcon, HintTrigger } from "@/shared/ui"

import type { GuildRaidHitUnit } from "../api/guild-raid-performance.api"
import { useTeamMinimumPlayers } from "../model/team-minimum-players"

/**
 * `full`: the six portraits side by side, 2px apart (250px). `stack`: each overlaps the one before by 16px (160px),
 * the lead hero on top; for places the full strip doesn't fit (handout: Team strips). `compact`: the stack at
 * `portrait-xs` (32px), each overlapping by 12px (132px), for a row that holds other columns (the hit table
 * with Target, the Leaderboard).
 */
export type TeamStripLayout = "full" | "stack" | "compact"

type PortraitData = {
  key: string
  name: string
  label: string
  src: string | undefined
}

/**
 * A hit's team at the row portrait size (`portrait-sm`, style guide rule 6; `portrait-xs` in `compact`): its heroes in slot order, then
 * its Machine of War, every portrait round. Each portrait is a button named in its tooltip; hover, keyboard focus or a touch lifts
 * it forward, and on touch, sliding across the strip lifts each portrait in turn.
 * `null` units mean the API hid the team (fewer players used it than the guild's team minimum); an empty list means the hit carried no team.
 */
export function TeamStrip({
  units,
  layout = "full",
  className,
}: {
  units: readonly GuildRaidHitUnit[] | null | undefined
  layout?: TeamStripLayout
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
  const portraits: PortraitData[] = heroes.map((unit, index) => {
    const name = t(`characters:${unit.unitId}`, { defaultValue: unit.unitId })
    return {
      key: `${unit.unitId}-${unit.position}`,
      name,
      label: t("guildPerformance:team.hero", { n: index + 1, name }),
      src: characterIcon(unit.unitId as UnitId),
    }
  })
  if (machine) {
    const name = t(`mows:${machine.unitId}`, { defaultValue: machine.unitId })
    portraits.push({
      key: `${machine.unitId}-mow`,
      name,
      label: t("guildPerformance:team.machineOfWar", { name }),
      src: mowIcon(machine.unitId as UnitId),
    })
  }

  return (
    <Portraits
      className={className}
      label={t("guildPerformance:team.label")}
      layout={layout}
      portraits={portraits}
    />
  )
}

function Portraits({
  portraits,
  layout,
  label,
  className,
}: {
  portraits: readonly PortraitData[]
  layout: TeamStripLayout
  label: string
  className?: string
}) {
  const strip = useRef<HTMLDivElement>(null)
  const [lifted, setLifted] = useState<number | null>(null)
  const [touched, setTouched] = useState(false)

  // A touch leaves its portrait lifted until the next tap elsewhere.
  useEffect(() => {
    if (!touched) return
    const clear = (event: PointerEvent) => {
      if (!strip.current?.contains(event.target as Node)) {
        setLifted(null)
        setTouched(false)
      }
    }
    document.addEventListener("pointerdown", clear)
    return () => document.removeEventListener("pointerdown", clear)
  }, [touched])

  // Touch input stays captured by the pressed element, so the portrait under the finger comes from its position.
  const liftUnderFinger = (event: ReactPointerEvent) => {
    if (event.pointerType !== "touch") return
    const element = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-portrait]")
    if (element && strip.current?.contains(element)) {
      setLifted(Number(element.dataset.portrait))
      setTouched(true)
    }
  }

  return (
    <div
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 touch-pan-y items-center",
        layout === "full" && "gap-0.5",
        className
      )}
      onPointerDown={liftUnderFinger}
      onPointerMove={(event) => {
        if (event.buttons > 0) liftUnderFinger(event)
      }}
      ref={strip}
      role="group"
    >
      {portraits.map((portrait, index) => (
        <Portrait
          index={index}
          key={portrait.key}
          lifted={lifted === index}
          onLift={(on) => {
            if (touched) return
            setLifted((current) =>
              on ? index : current === index ? null : current
            )
          }}
          compact={layout === "compact"}
          overlapped={layout !== "full"}
          portrait={portrait}
          stackOrder={portraits.length - index}
        />
      ))}
    </div>
  )
}

function Portrait({
  portrait,
  index,
  overlapped,
  compact,
  lifted,
  stackOrder,
  onLift,
}: {
  portrait: PortraitData
  index: number
  overlapped: boolean
  compact: boolean
  lifted: boolean
  /** Higher sits on top; the lead hero is highest. */
  stackOrder: number
  onLift: (on: boolean) => void
}) {
  return (
    <Tooltip open={lifted}>
      <TooltipTrigger asChild>
        <Pressable
          variant="art"
          aria-label={portrait.label}
          className={cn(
            "relative inline-flex shrink-0 transition-transform duration-150 outline-none motion-reduce:transition-none",
            "rounded-full",
            overlapped && "ring-2 ring-card",
            overlapped && index > 0 && (compact ? "-ml-3" : "-ml-4"),
            lifted && "-translate-y-1 scale-108 ring-2 ring-accent"
          )}
          data-portrait={index}
          onBlur={() => onLift(false)}
          onClick={() => onLift(true)}
          onFocus={() => onLift(true)}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") onLift(true)
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") onLift(false)
          }}
          style={{ zIndex: lifted ? 10 : stackOrder }}
          type="button"
        >
          <EntityIcon
            alt=""
            className="rounded-full bg-muted"
            fallback={portrait.name}
            size={compact ? "portrait-xs" : "portrait-sm"}
            src={portrait.src}
          />
        </Pressable>
      </TooltipTrigger>
      <TooltipContent side="bottom">{portrait.name}</TooltipContent>
    </Tooltip>
  )
}

/** A 28px dashed "Team hidden" pill whose hint says why (a team fewer players used than the guild's minimum). */
function LockedTeam({ className }: { className?: string }) {
  const { t } = useTranslation("guildPerformance")
  const reason = t("team.hiddenReason", { minimum: useTeamMinimumPlayers() })
  return (
    <HintTrigger
      className={cn(
        "h-7 gap-1 rounded-full border border-dashed border-border px-2.5 text-xs text-muted-foreground",
        className
      )}
      hint={reason}
      label={reason}
    >
      <Lock aria-hidden className="size-icon-xs" />
      {t("team.hidden")}
    </HintTrigger>
  )
}
