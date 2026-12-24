import { lazy, Suspense } from "react"

// The dialog carries the game-file parser; load it on first open, not with the page.
const LinkDialog = lazy(() =>
  import("./link-dialog").then((m) => ({ default: m.LinkDialog }))
)

/** The Link dialog for pages that open it themselves (Guild War's Auto mode). Windows only. */
export function LazyLinkDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (!open) return null
  return (
    <Suspense fallback={null}>
      <LinkDialog onOpenChange={onOpenChange} open platform="windows" />
    </Suspense>
  )
}
