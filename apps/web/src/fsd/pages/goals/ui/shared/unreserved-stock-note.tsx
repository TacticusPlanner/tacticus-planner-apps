import { useTranslation } from "react-i18next"

/** Under a paused goal's owned/needed chips: the plan doesn't keep that stock for it, so an active
 *  goal can show the same pieces (`showsUnreservedStock`). */
export function UnreservedStockNote() {
  const { t } = useTranslation()
  return (
    <p
      className="text-xs text-muted-foreground"
      data-testid="goal-unreserved-stock"
    >
      {t("goals.overview.unreservedStock")}
    </p>
  )
}
