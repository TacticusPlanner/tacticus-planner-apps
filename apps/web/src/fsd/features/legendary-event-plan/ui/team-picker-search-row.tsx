import { useId, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { ChevronDown } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { CountBadge } from "@/shared/ui"

/** The picker's search row. On desktop the options (switches, Sort) sit beside the search. On
 *  phones they fold under one Options disclosure, so the unit grid gets the room (audit D1), and
 *  open in the editor's own body: no second sheet over the editor sheet (ui-style-guide rule 8).
 *  `activeCount` is how many switches are on, so a folded "Only unlocked" still shows. */
export function TeamPickerSearchRow({
  isMobile,
  search,
  options,
  activeCount,
}: {
  isMobile: boolean
  search: (className: string) => ReactNode
  options: ReactNode
  activeCount: number
}) {
  const { t } = useTranslation("legendaryEvents")
  const [open, setOpen] = useState(false)
  const panelId = useId()
  if (!isMobile) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        {search("max-w-xs")}
        {options}
      </div>
    )
  }
  return (
    <>
      <div className="flex flex-nowrap items-center gap-3">
        {search("min-w-0 flex-1")}
        <Button
          aria-controls={panelId}
          aria-expanded={open}
          data-testid="team-picker-options"
          onClick={() => setOpen((current) => !current)}
          type="button"
          variant="outline"
        >
          {t("teams.picker.options")}
          <CountBadge count={activeCount} />
          <ChevronDown
            aria-hidden
            className={cn("transition-transform", open && "rotate-180")}
          />
        </Button>
      </div>
      <div
        className="flex flex-col gap-3"
        data-testid="team-picker-options-panel"
        hidden={!open}
        id={panelId}
      >
        {options}
      </div>
    </>
  )
}
