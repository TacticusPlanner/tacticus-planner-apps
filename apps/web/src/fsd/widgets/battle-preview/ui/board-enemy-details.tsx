import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@workspace/ui/components/popover"

import { DetailsSheet } from "@/shared/ui"

import type { EnemyTileViewModel } from "../model/enemy-tile"
import { useEnemyLabels } from "../model/enemy-label"
import { EnemyDetail } from "./enemy-detail"

/**
 * The details of an enemy picked on the board, as its enemy tile shows them: a popover beside its
 * portrait on desktop, a content-height details sheet on mobile. Closing it returns focus to the
 * portrait.
 */
export function BoardEnemyDetails({
  picked,
  isMobile,
  onClose,
}: {
  picked: { tile: EnemyTileViewModel; element: SVGGElement } | null
  isMobile: boolean
  onClose: () => void
}) {
  const { t } = useTranslation("legendaryEvents")
  const { enemyName } = useEnemyLabels()
  // The last picked portrait: the popover's anchor, and where focus returns once it closes.
  const [element, setElement] = useState<SVGGElement | null>(null)
  if (picked && picked.element !== element) setElement(picked.element)
  const anchor = useMemo(() => ({ current: element }), [element])
  const name = picked ? enemyName(picked.tile) : ""
  const onOpenChange = (open: boolean) => {
    if (!open) onClose()
  }

  if (isMobile) {
    return (
      <DetailsSheet
        description={t("battles.enemy.detailDescription")}
        descriptionHidden
        onOpenChange={onOpenChange}
        open={picked !== null}
        testId="battle-board-enemy-sheet"
        title={name}
      >
        {picked ? <EnemyDetail tile={picked.tile} /> : null}
      </DetailsSheet>
    )
  }
  return (
    <Popover onOpenChange={onOpenChange} open={picked !== null}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent
        aria-label={name}
        className="w-80"
        data-testid="battle-board-enemy-popover"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          anchor.current?.focus()
        }}
      >
        {picked ? <EnemyDetail tile={picked.tile} /> : null}
      </PopoverContent>
    </Popover>
  )
}
