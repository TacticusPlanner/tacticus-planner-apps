import type { ReactNode } from "react"

/**
 * Notes that explain a figure or a chart (how it is worked out, how to read it), closed until opened:
 * the style guide's copy rule keeps explanations collapsed by default.
 */
export function HowToRead({
  summary,
  children,
  "data-testid": testId,
}: {
  summary: string
  children: ReactNode
  "data-testid"?: string
}) {
  return (
    <details className="text-xs text-muted-foreground" data-testid={testId}>
      {/* A 44px tap area on touch without changing the line's height (audit D5). */}
      <summary className="relative cursor-pointer text-sm font-medium text-foreground pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-3">
        {summary}
      </summary>
      <div className="mt-1 text-sm">{children}</div>
    </details>
  )
}
