import { useId, useState } from "react"
import type { ComponentProps, ReactElement } from "react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

/**
 * A labelled button or select trigger that can't be used now, and why (ui-style-guide rule 8). The control stays
 * focusable (`aria-disabled` rather than `disabled`), and hover, focus and a tap show `reason`. It blocks the
 * control's own press; keep a `Select` around a trigger closed with `open={false}`, since keys open it too.
 * Icon-only buttons use `IconButton`'s `disabledReason`.
 */
export function DisabledReason({
  reason,
  children,
  className,
  ...props
}: {
  reason: string
  /** The control: one element that takes a trigger's props. */
  children: ReactElement
} & Omit<ComponentProps<typeof TooltipTrigger>, "children" | "asChild">) {
  const [open, setOpen] = useState(false)
  const reasonId = useId()
  return (
    <>
      <Tooltip onOpenChange={setOpen} open={open}>
        <TooltipTrigger
          {...props}
          aria-describedby={reasonId}
          aria-disabled
          asChild
          className={cn(
            "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
            className
          )}
          onClick={(event) => event.preventDefault()}
          onPointerDown={(event) => {
            // Keep the reason open under a mouse press (Radix closes a tooltip on pointerdown).
            if (event.pointerType !== "touch") event.preventDefault()
          }}
        >
          {children}
        </TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
      <span hidden id={reasonId}>
        {reason}
      </span>
    </>
  )
}
