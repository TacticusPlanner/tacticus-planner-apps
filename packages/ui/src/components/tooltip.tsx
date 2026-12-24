"use client"

import * as React from "react"
import { Tooltip as TooltipPrimitive } from "radix-ui"

import { cn } from "@workspace/ui/lib/utils"

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

// Radix's Tooltip only opens on hover/focus and explicitly ignores touch pointers (there's no
// hover on touch devices), so tapping a trigger on mobile never shows it. This context lets
// TooltipTrigger toggle `open` itself on tap, alongside Radix's own hover/focus handling for
// mouse/keyboard users, and TooltipContent closes it again on the next tap anywhere else.
const TooltipTouchContext = React.createContext<{
  open: boolean
  setOpen: (open: boolean) => void
} | null>(null)

function Tooltip({
  open: openProp,
  defaultOpen,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(
    defaultOpen ?? false
  )
  const open = openProp ?? uncontrolledOpen
  const setOpen = React.useCallback(
    (value: boolean) => {
      setUncontrolledOpen(value)
      onOpenChange?.(value)
    },
    [onOpenChange]
  )

  return (
    <TooltipTouchContext.Provider value={{ open, setOpen }}>
      <TooltipPrimitive.Root
        data-slot="tooltip"
        open={open}
        onOpenChange={setOpen}
        {...props}
      />
    </TooltipTouchContext.Provider>
  )
}

/**
 * A tooltip trigger that also opens on touch: a tap toggles the tooltip (a link still navigates).
 * With `disableTouchToggle` a tap only runs the trigger's own action.
 */
function TooltipTrigger({
  onClick,
  onPointerDown,
  onFocus,
  disableTouchToggle = false,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger> & {
  /** Skip the tap-to-open behaviour below: a trigger whose own tap action must stay the only
   *  thing a tap does (it offers its details to touch users some other way, e.g. long-press). */
  disableTouchToggle?: boolean
}) {
  const context = React.useContext(TooltipTouchContext)
  const isTouchRef = React.useRef(false)
  // Our own record of whether a tap opened the tooltip, kept independent of Radix's internal
  // `open` — a tap also focuses the trigger, and Radix's trigger opens on focus and closes again
  // on every click (regardless of pointer type) as its normal hover/keyboard behavior. Reading its
  // `open` back inside our own click handler would fight those, since they run as separate events
  // around ours: it's what causes the tooltip to flash open then immediately close on the first
  // tap, only "sticking" on a second tap.
  const tapOpenedRef = React.useRef(false)
  // Set when this same tap's focus event lands (see onFocus below), consumed by the click that
  // ends the tap — that click should just confirm the auto-opened state instead of toggling it.
  const openedByFocusRef = React.useRef(false)

  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      onPointerDown={(event) => {
        onPointerDown?.(event)
        isTouchRef.current = event.pointerType === "touch"
        if (isTouchRef.current && !context?.open) {
          // Tapping elsewhere may have closed the tooltip since our last tap on this trigger —
          // resync before Radix's own pointerdown handler (which can also close it) runs.
          tapOpenedRef.current = false
        }
      }}
      onFocus={(event) => {
        onFocus?.(event)
        if (isTouchRef.current && !disableTouchToggle) {
          openedByFocusRef.current = true
        }
      }}
      onClick={(event) => {
        onClick?.(event)
        if (!isTouchRef.current || disableTouchToggle) return
        // A link trigger (e.g. a sidebar nav item) must navigate on tap, not toggle its tooltip:
        // the preventDefault below would also cancel the link's navigation, leaving taps dead on
        // touch devices (only long-press > Open in new tab worked).
        if (isLinkTrigger(event.currentTarget)) return
        // Stop Radix's own click handler from closing what we're about to open/toggle.
        event.preventDefault()
        if (openedByFocusRef.current) {
          openedByFocusRef.current = false
          tapOpenedRef.current = true
          context?.setOpen(true)
          return
        }
        const next = !tapOpenedRef.current
        tapOpenedRef.current = next
        context?.setOpen(next)
      }}
      {...props}
    />
  )
}

function isLinkTrigger(element: EventTarget) {
  return element instanceof Element && element.closest("a[href]") !== null
}

/**
 * `variant="card"` uses the popover colours instead of the inverted ones, for content that carries
 * its own colours (coloured game text).
 */
function TooltipContent({
  className,
  sideOffset = 0,
  variant = "default",
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content> & {
  variant?: "default" | "card"
}) {
  const context = React.useContext(TooltipTouchContext)

  // While a touch-opened tooltip is showing, close it on the next tap anywhere else. Deferred by
  // a tick so the very tap that opened it doesn't immediately close it too.
  React.useEffect(() => {
    if (!context?.open) return
    /** Closes the tooltip on a tap anywhere; mouse and pen clicks are left to Radix. */
    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return
      context.setOpen(false)
    }
    const id = window.setTimeout(() => {
      document.addEventListener("pointerdown", handlePointerDown)
    }, 0)
    return () => {
      window.clearTimeout(id)
      document.removeEventListener("pointerdown", handlePointerDown)
    }
  }, [context])

  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        className={cn(
          "z-50 inline-flex w-fit max-w-xs origin-(--radix-tooltip-content-transform-origin) items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs has-data-[slot=kbd]:pr-1.5 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-lg data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
          variant === "card"
            ? "bg-popover text-popover-foreground shadow-lg ring-1 ring-foreground/10"
            : "bg-foreground text-background",
          className
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow
          className={cn(
            // eslint-disable-next-line better-tailwindcss/no-restricted-classes -- shadcn hairline offset, off the spacing scale
            "z-50 size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-xs data-[side=left]:translate-x-[-1.5px] data-[side=right]:translate-x-[1.5px]",
            variant === "card"
              ? "bg-popover fill-popover"
              : "bg-foreground fill-foreground"
          )}
        />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
