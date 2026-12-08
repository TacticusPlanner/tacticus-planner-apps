import { useTranslation } from "react-i18next"

import { InfoPopover } from "@/shared/ui"

/** The page-wide note that every clear, point and token estimate on the event page comes from a raw
 *  power comparison, so real battle results can differ: an "About estimates" info button right
 *  after the headings whose figures are estimates (Run status, Event board, Synced progress; LE
 *  audit 2, E4), not a row of its own. */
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
