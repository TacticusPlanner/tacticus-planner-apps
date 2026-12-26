import { lazy, Suspense } from "react"

// The dialog carries the game-file parser; load it on first open, not with the page.
const LinkDialog = lazy(() =>
  import("./link-dialog").then((m) => ({ default: m.LinkDialog }))
)

/** The Link dialog for pages that open it themselves (Guild War's Auto mode). Windows only. */
export function LazyLinkDialog({
  open,
  onOpenChange,
  onCloseAutoFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Where focus goes on close: the dialog opens from state, not from a trigger. */
  onCloseAutoFocus?: (event: Event) => void
}) {
  if (!open) return null
  return (
    <Suspense fallback={null}>
      <LinkDialog
        onCloseAutoFocus={onCloseAutoFocus}
        onOpenChange={onOpenChange}
        open
        platform="windows"
      />
    </Suspense>
  )
}
