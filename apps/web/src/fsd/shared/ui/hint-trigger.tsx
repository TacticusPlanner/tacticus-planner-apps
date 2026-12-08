import type { ReactNode } from "react"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"
import { Pressable } from "@workspace/ui/components/pressable"

import { useCoarsePointer } from "../lib"

/**
 * A design-system hint on something small that has no visible name of its own (an icon chip, a
 * truncated note): a focusable button named by `label`, whose hint is a Tooltip with a mouse and a
 * Popover on touch, where hover never happens. `hint` is the richer content (lines, a heading); it
 * defaults to `label`. Use it instead of a native `title`, which keyboard and touch users never see.
 * `touchTarget` grows the hit area to 44px tall on touch for a trigger on its own short line (a
 * pseudo-element, so the layout keeps its size); leave it off where triggers sit close together.
 */
export function HintTrigger({
  label,
  hint,
  children,
  className,
  touchTarget = false,
  "data-testid": testId,
}: {
  label: string
  hint?: ReactNode
  children: ReactNode
  className?: string
  touchTarget?: boolean
  "data-testid"?: string
}) {
  const coarse = useCoarsePointer()
  const trigger = (
    <Pressable
      aria-label={label}
      className={cn(
        "inline-flex cursor-default items-center rounded-sm text-left",
        touchTarget &&
          "relative pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-3.5",
        className
      )}
      data-testid={testId}
    >
      {children}
    </Pressable>
  )
  const content = hint ?? label
  if (coarse) {
    return (
      <Popover>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent className="w-72 text-sm">{content}</PopoverContent>
      </Popover>
    )
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>{trigger}</TooltipTrigger>
      <TooltipContent>{content}</TooltipContent>
    </Tooltip>
  )
}

/** A hint's content as lines: the first is its heading, the rest follow in the muted body style. */
export function HintLines({ lines }: { lines: readonly string[] }) {
  const [heading, ...rest] = lines
  return (
    <span className="grid gap-0.5">
      <span className="font-medium">{heading}</span>
      {rest.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </span>
  )
}
