import type { ComponentProps, ReactNode } from "react"
import { Link } from "react-router"
import { CommandShortcut } from "@workspace/ui/components/command-shortcut"
import { Pressable } from "@workspace/ui/components/pressable"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

/**
 * A navigation tooltip's body: the entry's name on the first line (with an optional key hint), its
 * description below. The desktop rail and the section menu share it, so every navigation entry
 * explains itself the same way.
 */
export function NavTooltipBody({
  title,
  description,
  shortcut,
}: {
  title: ReactNode
  description?: ReactNode
  shortcut?: string
}) {
  return (
    <span className="flex flex-col gap-0.5">
      <span className="flex items-center gap-2 font-semibold">
        {title}
        {shortcut === undefined ? null : (
          <CommandShortcut className="text-current opacity-70">
            {shortcut}
          </CommandShortcut>
        )}
      </span>
      {description === undefined ? null : <span>{description}</span>}
    </span>
  )
}

type NavRailItemProps = {
  /** The glyph drawn inside the indicator pill. */
  icon: ReactNode
  /** The visible name under the pill. */
  label: ReactNode
  /** The tooltip's body, usually a `NavTooltipBody`. */
  tooltip: ReactNode
  active?: boolean
  /** `primary` fills the pill (Create goal); `default` tints it only when active or hovered. */
  tone?: "default" | "primary"
  /** Extra classes for the pill, e.g. a status colour. */
  indicatorClassName?: string
  /** `circle` draws a round 40px button (the rail's tools: tour, Create goal, Sync), whose label
   *  is hidden on short windows; `pill` is a 56×32 destination indicator. */
  shape?: "pill" | "circle"
  /** Drawn over the pill's corner (a live dot, a stale-data mark). */
  badge?: ReactNode
  className?: string
} & (
  | ({ to: string } & Omit<ComponentProps<typeof Link>, "to" | "children">)
  | ({ to?: undefined } & Omit<ComponentProps<"button">, "children">)
)

/**
 * One destination or tool in the desktop rail: an icon in a 56×32 indicator pill (or, for a tool,
 * a 40px circle) with its label below (Material 3 navigation rail), and a tooltip on the right.
 * With `to` it is a link, else a button. On short windows the item tightens, and a circle's label
 * becomes screen-reader only (the tooltip still names it), so the whole rail fits.
 */
export function NavRailItem({
  icon,
  label,
  tooltip,
  active = false,
  tone = "default",
  shape = "pill",
  indicatorClassName,
  badge,
  className,
  ...props
}: NavRailItemProps) {
  const itemClassName = cn(
    "group/rail flex w-full flex-col items-center gap-1 rounded-lg px-0.5 py-1 outline-hidden focus-visible:ring-3 focus-visible:ring-sidebar-ring disabled:pointer-events-none disabled:opacity-50 short:py-0.5",
    className
  )
  const shared = {
    className: itemClassName,
    "data-active": active,
    "data-shape": shape,
  }
  const content = (
    <>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-full transition-colors [&_svg]:size-icon [&_svg]:shrink-0",
          shape === "circle" ? "size-10" : "h-8 w-14",
          tone === "primary"
            ? "bg-primary text-primary-foreground group-hover/rail:bg-primary/90"
            : active
              ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_0_0_0_1px_var(--sidebar-ring)]"
              : "text-sidebar-foreground group-hover/rail:bg-sidebar-accent/60",
          indicatorClassName
        )}
        data-slot="nav-rail-indicator"
      >
        {icon}
        {badge}
      </span>
      <span
        className={cn(
          "w-full text-center text-xs/4 text-balance",
          shape === "circle" && "short:sr-only",
          active
            ? "font-semibold text-sidebar-accent-foreground"
            : "text-muted-foreground group-hover/rail:text-sidebar-foreground"
        )}
        data-slot="nav-rail-label"
      >
        {label}
      </span>
    </>
  )

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {props.to === undefined ? (
          <Pressable {...shared} variant="art" {...props}>
            {content}
          </Pressable>
        ) : (
          <Link {...shared} {...props}>
            {content}
          </Link>
        )}
      </TooltipTrigger>
      <TooltipContent align="center" side="right">
        {tooltip}
      </TooltipContent>
    </Tooltip>
  )
}
