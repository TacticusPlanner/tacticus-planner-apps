import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { ExternalLink, Info } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"

/** A link out to the Tacticus wiki (or another reference page), opened in a new tab. */
export function WikiLink({
  href,
  children,
  className,
  "data-testid": testId,
}: {
  href: string
  children?: ReactNode
  className?: string
  "data-testid"?: string
}) {
  const { t } = useTranslation("common")
  return (
    <a
      className={cn(
        "inline-flex items-center gap-1 self-start text-xs font-semibold text-primary underline-offset-2 hover:underline",
        className
      )}
      data-testid={testId}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {children ?? t("infoPopover.wikiLink")}
      <ExternalLink aria-hidden className="size-icon-sm" />
    </a>
  )
}

/**
 * An "i" glyph that explains how a page or a rule works: a popover on every device (not a tooltip),
 * so its wiki link can be clicked. `label` names the glyph and heads the popover; `children` is
 * the explanation; `wikiHref` adds a "Read more on the wiki" link.
 */
export function InfoPopover({
  label,
  children,
  wikiHref,
  className,
  "data-testid": testId,
}: {
  label: string
  children: ReactNode
  wikiHref?: string
  className?: string
  "data-testid"?: string
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          aria-label={label}
          className={cn("text-muted-foreground", className)}
          data-testid={testId}
          size="icon-xs"
          variant="ghost"
        >
          <Info aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="grid gap-2 text-sm">
        <PopoverTitle>{label}</PopoverTitle>
        <div className="grid gap-2 text-muted-foreground">{children}</div>
        {wikiHref ? (
          <WikiLink
            data-testid={testId ? `${testId}-wiki` : undefined}
            href={wikiHref}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
