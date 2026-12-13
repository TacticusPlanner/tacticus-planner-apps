import { useTranslation } from "react-i18next"
import { Check } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"

import { FloatingBar } from "@/shared/ui"

/**
 * The exit control of the mobile reorder mode, pinned to the bottom of the viewport so it stays in
 * reach while lower rows are dragged — the header's toggle may be scrolled far out of view by then.
 * "Done" only leaves the mode: each drop is saved as it completes. The status line beside it is a
 * polite live region, so a save in flight is perceivable next to the list.
 */
export function MobileReorderBar({
  onDone,
  pending,
  hint,
}: {
  onDone: () => void
  pending: boolean
  /** The idle status line; defaults to the goal list's drag hint. */
  hint?: string
}) {
  const { t } = useTranslation()
  return (
    <FloatingBar
      className="sticky bottom-[calc(var(--mobile-nav-height)+0.75rem)] mr-17 flex items-center justify-between gap-3 p-2 pl-4"
      data-testid="mobile-reorder-bar"
    >
      <p
        className="flex items-center gap-2 text-sm text-muted-foreground"
        data-testid="mobile-reorder-status"
        role="status"
      >
        {pending ? (
          <>
            <Spinner aria-hidden />
            {t("goals.order.saving")}
          </>
        ) : (
          (hint ?? t("goals.order.dragHint"))
        )}
      </p>
      <Button
        className="min-h-11 min-w-24"
        data-testid="mobile-reorder-done"
        onClick={onDone}
        size="lg"
      >
        <Check aria-hidden />
        {t("goals.project.reorderDone")}
      </Button>
    </FloatingBar>
  )
}
