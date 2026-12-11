import type { ReactNode } from "react"
import { Inbox, SearchX } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"

import { hasNode } from "../lib"

/**
 * The one empty state (ui-style-guide copy rule 4: say what is missing, offer one way forward): a
 * dashed box with an icon, a title, one sentence and the actions, centered.
 *
 * - `variant="empty"`: nothing exists yet ("No goals yet" + "Create goal").
 * - `variant="no-match"`: the search or filters match nothing; pass "Clear filters" (or "Clear
 *   search" when only the search is set) as the action.
 * - `size="compact"`: one row (icon, title and sentence), for a secondary section whose emptiness
 *   is expected, such as a run history before the first run (feedback Dec 10).
 *
 * It is a live region (`role="status"`), so a filter change that empties the list is announced.
 */
export function EmptyState({
  variant = "empty",
  icon,
  title,
  description,
  actions,
  className,
  testId,
  size = "default",
}: {
  variant?: "empty" | "no-match"
  size?: "default" | "compact"
  /** Overrides the variant's icon (an inbox, or a crossed-out magnifier). */
  icon?: LucideIcon
  title?: ReactNode
  description?: ReactNode
  /** Usually one outline button. */
  actions?: ReactNode
  className?: string
  testId?: string
}) {
  const Icon = icon ?? (variant === "no-match" ? SearchX : Inbox)
  if (size === "compact") {
    return (
      <CompactEmptyState
        actions={actions}
        className={className}
        description={description}
        icon={Icon}
        testId={testId}
        title={title}
        variant={variant}
      />
    )
  }
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-10 text-center",
        className
      )}
      data-testid={testId}
      data-variant={variant}
      role="status"
    >
      <Icon aria-hidden className="size-icon-lg text-muted-foreground" />
      {hasNode(title) || hasNode(description) ? (
        <div className="flex max-w-prose flex-col gap-1">
          {hasNode(title) ? <p className="font-semibold">{title}</p> : null}
          {hasNode(description) ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      ) : null}
      {hasNode(actions) ? (
        <div className="flex flex-wrap justify-center gap-2">{actions}</div>
      ) : null}
    </div>
  )
}

/** `EmptyState`'s one-row form. */
function CompactEmptyState({
  variant,
  icon: Icon,
  title,
  description,
  actions,
  className,
  testId,
}: {
  variant: "empty" | "no-match"
  icon: LucideIcon
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  className?: string
  testId?: string
}) {
  const hasTitle = hasNode(title)
  const hasDescription = hasNode(description)
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border border-dashed px-4 py-3 text-sm",
        className
      )}
      data-size="compact"
      data-testid={testId}
      data-variant={variant}
      role="status"
    >
      <Icon aria-hidden className="size-icon shrink-0 text-muted-foreground" />
      <p className="min-w-0 flex-1">
        {hasTitle ? <span className="font-medium">{title}</span> : null}
        {hasTitle && hasDescription ? " · " : null}
        {hasDescription ? (
          <span className="text-muted-foreground">{description}</span>
        ) : null}
      </p>
      {hasNode(actions) ? (
        <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>
      ) : null}
    </div>
  )
}
