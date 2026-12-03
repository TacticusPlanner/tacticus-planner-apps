import { useTranslation } from "react-i18next"
import { cn } from "@workspace/ui/lib/utils"

import type { GuildRaidLoopOutcome } from "../api/guild-raid-performance.api"

const placementClass: Record<number, string> = {
  1: "bg-placement-1 text-background",
  2: "bg-placement-2 text-background",
  3: "bg-placement-3 text-background",
}

/** A leaderboard place: gold, silver and bronze for 1–3, outlined after. Ties share a number. */
export function PlacementBadge({ place }: { place: number }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <span
      aria-label={t("placement.label", { place })}
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
        placementClass[place] ?? "border border-border text-muted-foreground"
      )}
    >
      {place}
    </span>
  )
}

/**
 * What happened to an encounter in a loop, by shape as well as colour: filled = killed, ring = still
 * alive, dash = skipped, nothing = not started.
 */
export function OutcomeMark({
  outcome,
  className,
}: {
  outcome: GuildRaidLoopOutcome
  className?: string
}) {
  const { t } = useTranslation("guildPerformance")
  const label = t(`outcome.${outcome}`)
  if (outcome === "NotStarted") {
    return (
      <span
        aria-label={label}
        className={cn("inline-block size-2.5", className)}
        role="img"
      />
    )
  }
  return (
    <span
      aria-label={label}
      className={cn(
        "inline-block shrink-0",
        outcome === "Killed" && "size-2.5 rounded-full bg-band-above",
        outcome === "Alive" &&
          "size-2.5 rounded-full border-2 border-band-around",
        outcome === "Skipped" && "h-0.5 w-2.5 rounded-full bg-muted-foreground",
        className
      )}
      role="img"
    />
  )
}

export type StatusChipKind =
  "you" | "former" | "live" | "final" | "now" | "battle" | "bomb"

const chipClass: Record<StatusChipKind, string> = {
  you: "bg-primary text-primary-foreground",
  former: "border border-border text-muted-foreground",
  live: "bg-success text-success-foreground",
  final: "border border-border text-muted-foreground",
  now: "bg-band-around text-background",
  battle: "border border-border text-muted-foreground",
  bomb: "border border-band-around text-band-around",
}

/** A small status chip: You, Former, Live, Final, NOW, Battle, Bomb. */
export function StatusChip({
  kind,
  className,
}: {
  kind: StatusChipKind
  className?: string
}) {
  const { t } = useTranslation("guildPerformance")
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-1.5 text-xs/5 font-medium",
        chipClass[kind],
        className
      )}
    >
      {t(`chips.${kind}`)}
    </span>
  )
}
