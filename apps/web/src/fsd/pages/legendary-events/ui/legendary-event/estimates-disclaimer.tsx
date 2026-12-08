import { useTranslation } from "react-i18next"

import { InfoPopover } from "@/shared/ui"

/** The page-wide note that every clear, point and token estimate on the event page comes from a raw
 *  power comparison, so real battle results can differ: an "About estimates" info button at the
 *  end of the tab strip (LE audit 2, E4), not a row of its own. */
export function EstimatesDisclaimer() {
  const { t } = useTranslation("legendaryEvents")
  return (
    <InfoPopover
      className="shrink-0"
      data-testid="legendary-event-estimates-disclaimer"
      label={t("estimates.label")}
    >
      <p>{t("estimates.disclaimer")}</p>
    </InfoPopover>
  )
}
