import { useTranslation } from "react-i18next"

import { InfoPopover } from "@/shared/ui"

/** The page-wide note that every clear, point and token estimate on the event page comes from a raw
 *  power comparison, so real battle results can differ: a labelled info button in the action row
 *  (audit E4), not an always-open line. */
export function EstimatesDisclaimer() {
  const { t } = useTranslation("legendaryEvents")
  return (
    <span className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
      <span className="max-sm:sr-only">{t("estimates.label")}</span>
      <InfoPopover
        data-testid="legendary-event-estimates-disclaimer"
        label={t("estimates.label")}
      >
        <p>{t("estimates.disclaimer")}</p>
      </InfoPopover>
    </span>
  )
}
