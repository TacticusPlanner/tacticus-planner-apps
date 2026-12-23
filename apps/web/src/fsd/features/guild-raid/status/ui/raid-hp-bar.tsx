import type { ReactNode } from "react"
import { cn } from "@workspace/ui/lib/utils"
import { Progress } from "@workspace/ui/components/progress"

/**
 * An encounter's HP left as a red bar; empty without a maximum. With a `label` the bar is tall and framed,
 * with the figures inside as in the game; without one the caller writes them beside it. `children` are drawn
 * over the bar, under the label.
 */
export function RaidHpBar({
  remaining,
  maximum,
  size = "default",
  label,
  children,
}: {
  remaining: number
  maximum: number
  size?: "default" | "sm"
  label?: string
  children?: ReactNode
}) {
  const bar = (
    <Progress
      className={cn(
        size === "sm" && "h-1.5",
        label && "h-7 rounded-md border-2 border-foreground/60"
      )}
      indicatorClassName={cn("bg-destructive", remaining <= 0 && "invisible")}
      value={maximum > 0 ? (remaining / maximum) * 100 : 0}
    />
  )
  if (!label) return bar
  return (
    <div className="relative w-full">
      {bar}
      {children}
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="rounded-sm bg-background/80 px-1.5 text-xs font-medium whitespace-nowrap tabular-nums">
          {label}
        </span>
      </span>
    </div>
  )
}
