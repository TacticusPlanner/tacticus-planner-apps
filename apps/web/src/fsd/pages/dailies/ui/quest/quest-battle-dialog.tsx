import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"

import type { QuestBattle } from "@/features/quest-event"
import {
  BattleNode,
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@/shared/ui"

/**
 * A quest battle on a phone (audit D1): full screen, titled "Battle 4 · Uncommon" with its node
 * frame, the detail in the body, and Previous / Next in the footer within thumb reach, so logging
 * every battle needs no trip back to the list.
 */
export function QuestBattleDialog({
  battle,
  open,
  onOpenChange,
  previous,
  next,
  position,
  children,
}: {
  battle: QuestBattle | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Opens the previous battle; undefined on the first. */
  previous: (() => void) | undefined
  /** Opens the next battle; undefined on the last. */
  next: (() => void) | undefined
  /** "4 / 17". */
  position: string
  children: ReactNode
}) {
  const { t } = useTranslation(["quest", "progression"])
  return (
    <ResponsiveDialog
      data-testid="quest-battle-sheet"
      onOpenChange={onOpenChange}
      open={open && !!battle}
    >
      {battle ? (
        <>
          <ResponsiveDialogHeader className="flex-row items-center gap-2">
            <BattleNode
              className="size-portrait-sm shrink-0"
              kind="standard"
              label={String(battle.number)}
            />
            <div className="min-w-0">
              <ResponsiveDialogTitle>
                {t("quest:detail.title", {
                  number: battle.number,
                  tier: t(`progression:rarities.${battle.tier}`),
                })}
              </ResponsiveDialogTitle>
              <ResponsiveDialogDescription className="sr-only">
                {t("quest:detail.description")}
              </ResponsiveDialogDescription>
            </div>
          </ResponsiveDialogHeader>
          <ResponsiveDialogBody className="flex min-w-0 flex-col gap-4">
            {children}
          </ResponsiveDialogBody>
          <ResponsiveDialogFooter>
            <div
              className="flex w-full items-center justify-between gap-2"
              data-testid="quest-battle-stepper"
            >
              <Button
                disabled={!previous}
                onClick={previous}
                size="sm"
                variant="outline"
              >
                <ChevronLeftIcon aria-hidden />
                {t("quest:nav.previous")}
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums">
                {position}
              </span>
              <Button
                disabled={!next}
                onClick={next}
                size="sm"
                variant="outline"
              >
                {t("quest:nav.next")}
                <ChevronRightIcon aria-hidden />
              </Button>
            </div>
          </ResponsiveDialogFooter>
        </>
      ) : null}
    </ResponsiveDialog>
  )
}
