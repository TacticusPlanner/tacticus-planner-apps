import { useId } from "react"
import type { ComponentProps, ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { Pressable } from "@workspace/ui/components/pressable"
import { cn } from "@workspace/ui/lib/utils"

/**
 * A page section that opens and closes: a card whose whole heading row is the toggle (title, an
 * optional one-line summary under it, a chevron at the right), and its body below while open. The
 * one look for a collapsible page section (Run forecast, Token plan, Upgrade impact, the wizard's
 * Assumptions); `HowToRead` stays for explanations of a figure. Controlled, so a caller can
 * remember or track the open state. With `empty` there is nothing to open: the heading row is plain
 * text whose summary says why (LE audit 4, T2: opening an empty section is a wasted tap).
 */
export function CollapsibleSection({
  title,
  icon,
  summary,
  open,
  onOpenChange,
  headingLevel = "h2",
  headingId,
  headingTestId,
  testId,
  toggleTestId,
  summaryTestId,
  className,
  empty = false,
  children,
  ...sectionProps
}: Omit<ComponentProps<"section">, "title"> & {
  title: ReactNode
  /** Art that stands for the section, before its title and summary. */
  icon?: ReactNode
  /** One line under the title, shown open or closed (pass nothing to hide it). */
  summary?: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  headingLevel?: "h2" | "h3"
  /** The heading's id, for a section labelled by it. */
  headingId?: string
  headingTestId?: string
  testId?: string
  toggleTestId?: string
  summaryTestId?: string
  className?: string
  /** Nothing to show: no toggle, no body, the summary says why. */
  empty?: boolean
  children: ReactNode
}) {
  const bodyId = useId()
  const Heading = headingLevel
  const heading = (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-base font-semibold">{title}</span>
      {summary === undefined || summary === null ? null : (
        <span
          className="text-sm font-normal text-muted-foreground"
          data-testid={summaryTestId}
        >
          {summary}
        </span>
      )}
    </span>
  )
  return (
    <section
      {...sectionProps}
      aria-labelledby={headingId}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3",
        className
      )}
      data-empty={empty || undefined}
      data-open={open && !empty}
      data-testid={testId}
    >
      <Heading className="min-w-0" data-testid={headingTestId} id={headingId}>
        {empty ? (
          <span
            className="flex min-h-11 w-full min-w-0 items-center gap-3"
            data-testid={toggleTestId}
          >
            {icon}
            {heading}
          </span>
        ) : (
          <Pressable
            aria-controls={bodyId}
            aria-expanded={open}
            className="flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg text-left"
            data-testid={toggleTestId}
            onClick={() => onOpenChange(!open)}
          >
            {icon}
            {heading}
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "size-icon shrink-0 text-muted-foreground transition-transform",
                open && "rotate-180"
              )}
            />
          </Pressable>
        )}
      </Heading>
      {empty ? null : (
        <div className="min-w-0" hidden={!open} id={bodyId}>
          {open ? children : null}
        </div>
      )}
    </section>
  )
}
