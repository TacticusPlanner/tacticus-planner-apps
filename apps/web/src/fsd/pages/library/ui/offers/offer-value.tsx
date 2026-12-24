import { useTranslation } from "react-i18next"
import { Badge } from "@workspace/ui/components/badge"

import type { OfferVerdict } from "../../model/offers/offer-deals"

const VERDICT_COLOURS: Record<OfferVerdict | "mixed", string> = {
  great: "bg-success text-success-foreground",
  fair: "bg-secondary text-secondary-foreground",
  poor: "bg-warning text-warning-foreground",
  mixed: "border-border bg-transparent text-muted-foreground",
}

/** Whether an offer is worth its price, in a word ("Depends on size" when its sizes differ). */
export function OfferVerdictBadge({
  verdict,
}: {
  verdict: OfferVerdict | "mixed"
}) {
  const { t } = useTranslation("library")
  return (
    <Badge
      className={VERDICT_COLOURS[verdict]}
      data-testid="library-offer-verdict"
      data-verdict={verdict}
    >
      {t(`offers.verdicts.${verdict}`)}
    </Badge>
  )
}
