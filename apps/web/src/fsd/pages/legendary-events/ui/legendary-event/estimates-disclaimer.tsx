import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { InfoPopover } from "@/shared/ui"

/** The page-wide note that every clear, point and token estimate on the event page comes from a raw
 *  power comparison, so real battle results can differ: an "About estimates" info button right
 *  after the headings whose figures are estimates (Run status, Event board, Synced progress; LE
 *  audit 2, E4), not a row of its own. A section with its own key (the board's rank colours and
 *  dashed line, the progress grid's marks) passes it as `children` under its own `label`, so the
 *  heading carries one (i) glyph, not two (LE audit 3, O1 / R3 / T3). */
export function EstimatesDisclaimer({
  label,
  children,
}: {
  label?: string
  children?: ReactNode
}) {
  const { t } = useTranslation("legendaryEvents")
  return (
    <InfoPopover
      className="shrink-0"
      data-testid="legendary-event-estimates-disclaimer"
      label={label ?? t("estimates.label")}
    >
      {children}
      <p>{t("estimates.disclaimer")}</p>
    </InfoPopover>
  )
}
