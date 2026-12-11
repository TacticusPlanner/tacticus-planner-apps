import { useId } from "react"
import type { ReactNode } from "react"
import { cn } from "@workspace/ui/lib/utils"

/**
 * A titled part of a page: the `<h2>` above the content (`text-lg font-semibold`), with the
 * section's own actions at the right of the heading row. The one place a page section's heading
 * sits, so a card below it never repeats the title inside (LE audit 2, X3). A collapsible section
 * is `CollapsibleSection`, whose heading is its toggle.
 */
export function PageSection({
  title,
  hint,
  actions,
  description,
  testId,
  headerTestId,
  id,
  className,
  children,
}: {
  title: ReactNode
  /** An info button about the section, right after the heading (`InfoPopover`). */
  hint?: ReactNode
  /** Controls for the whole section, at the right of the heading row. */
  actions?: ReactNode
  /** One line under the heading. */
  description?: ReactNode
  testId?: string
  /** A test id (and tour target) for the heading row with its description. */
  headerTestId?: string
  /** The section's id, for an in-page link. */
  id?: string
  className?: string
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      className={cn("flex min-w-0 flex-col gap-3", className)}
      data-testid={testId}
      id={id}
    >
      <div className="flex min-w-0 flex-col gap-0.5" data-testid={headerTestId}>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1">
            <h2 className="text-lg font-semibold" id={headingId}>
              {title}
            </h2>
            {hint}
          </span>
          {actions}
        </div>
        {description === undefined ? null : (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  )
}
