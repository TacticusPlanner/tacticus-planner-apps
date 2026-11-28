import { useId } from "react"
import { useTranslation } from "react-i18next"
import { CircleAlert, FilePen, Skull, Trophy, X } from "lucide-react"
import { guildWarTokenIcon } from "@workspace/game-catalog"
import type { Rarity } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { IconButton } from "@workspace/ui/components/icon-button"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { cn } from "@workspace/ui/lib/utils"

import type { TeamRoster } from "@/entities/team"
import { EntityIcon, FloatingBar } from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import type { FreeMows, LogBlock, Selection } from "../../model/offense"
import { CapChips } from "./cap-chips"
import { StagedTeam } from "./staged-team"

/** The reason Log attack is off, in a player's words. */
function useLogBlockText() {
  const { t } = useTranslation("guildWar")
  const unitName = useUnitName()
  return (block: LogBlock) => {
    switch (block.reason) {
      case "deployed":
      case "notOwned": {
        return t(`select.blocked.${block.reason}`, {
          name: unitName(
            block.kind === "mow" ? "Mow" : "Character",
            block.unitId
          ),
        })
      }
      default: {
        return t(`select.blocked.${block.reason}`)
      }
    }
  }
}

/** "No Machine of War · 2 available" while none is picked but one is free (a count of 0 shows
 *  nothing). It never blocks logging; a tap goes to where one can be picked. */
export function MowReminder({
  mows,
  onShow,
}: {
  mows: FreeMows
  onShow: () => void
}) {
  const { t } = useTranslation("guildWar")
  if (mows.count === 0) return null
  return (
    <Button
      className="border-warning-foreground/60 bg-warning text-warning-foreground hover:bg-warning/80"
      data-testid="guild-war-mow-reminder"
      onClick={onShow}
      size="sm"
      variant="outline"
    >
      <CircleAlert data-icon="inline-start" />
      {t(mows.fitting ? "select.noMowFit" : "select.noMow", {
        count: mows.count,
      })}
    </Button>
  )
}

/** Why Log attack is off, under the bar's buttons (a token when the war has none left). */
function BlockReason({
  block,
  id,
  className,
}: {
  block: LogBlock
  id: string
  className?: string
}) {
  const blockText = useLogBlockText()
  return (
    <p
      className={cn(
        "flex min-w-0 items-center gap-1.5 text-muted-foreground",
        className
      )}
      data-testid="guild-war-log-blocked"
      id={id}
    >
      {block.reason === "noTokens" ? (
        <EntityIcon alt="" size="icon" src={guildWarTokenIcon()} />
      ) : null}
      {blockText(block)}
    </p>
  )
}

/**
 * The phone's selection bar: the picked units, then the count, Clear selection and Log attack,
 * which opens the sheet where the result is saved (six portraits and the buttons don't fit one
 * row). The cap chips and the Machine of War reminder show in that sheet. It keeps clear of the
 * back-to-top button's column at the right.
 */
function PhoneSelectionBar({
  selection,
  roster,
  cap,
  block,
  pending,
  onClear,
  onLog,
}: {
  selection: Selection
  roster: TeamRoster | null
  cap: Rarity | undefined
  block: LogBlock | null
  pending: boolean
  onClear: () => void
  onLog: () => void
}) {
  const { t } = useTranslation("guildWar")
  const reasonId = useId()
  return (
    <FloatingBar
      className="sticky bottom-[calc(var(--mobile-nav-height)+1rem)] mr-14 flex flex-col gap-2 p-2"
      data-testid="guild-war-selection-bar"
    >
      <StagedTeam cap={cap} roster={roster} selection={selection} />
      <div className="flex items-center gap-2">
        <p aria-live="polite" className="pl-1 text-sm font-medium">
          {t("select.count", { count: selection.size })}
        </p>
        <span className="flex-1" />
        <IconButton label={t("select.clear")} onClick={onClear} variant="ghost">
          <X />
        </IconButton>
        <Button
          aria-describedby={block ? reasonId : undefined}
          disabled={block !== null || pending}
          onClick={onLog}
        >
          {t("select.logAttack")}
        </Button>
      </div>
      {block ? (
        <BlockReason block={block} className="px-1 text-xs" id={reasonId} />
      ) : null}
    </FloatingBar>
  )
}

/**
 * The contextual bar while units are picked (on phones, `PhoneSelectionBar`): the picked units, how many, the cap chips (under and
 * over the defenders' cap), why
 * logging is off, a reminder when no Machine of War is picked but one is free (it scrolls to them
 * and never blocks), Clear selection, Log with details, and Lost and Won, which log the attack at
 * once at the page's level, zone and rarity.
 */
export function SelectionBar({
  selection,
  roster,
  cap,
  mowsAvailable,
  onShowMows,
  block,
  pending,
  onClear,
  onLogDetails,
  onQuickLog,
}: {
  selection: Selection
  roster: TeamRoster | null
  cap: Rarity | undefined
  /** Free Machines of War when none is picked; a count of 0 shows no reminder. */
  mowsAvailable: FreeMows
  onShowMows: () => void
  block: LogBlock | null
  pending: boolean
  onClear: () => void
  onLogDetails: () => void
  onQuickLog: (result: "won" | "lost") => void
}) {
  const { t } = useTranslation("guildWar")
  const reasonId = useId()
  const isMobile = useIsMobile()
  if (isMobile) {
    return (
      <PhoneSelectionBar
        block={block}
        cap={cap}
        onClear={onClear}
        onLog={onLogDetails}
        pending={pending}
        roster={roster}
        selection={selection}
      />
    )
  }
  const off = block !== null || pending
  const describedBy = block ? reasonId : undefined
  return (
    <FloatingBar
      className="sticky bottom-3 flex flex-wrap items-center gap-x-3 gap-y-2 p-2 pl-4"
      data-testid="guild-war-selection-bar"
    >
      <StagedTeam cap={cap} roster={roster} selection={selection} />
      <p aria-live="polite" className="text-sm font-medium">
        {t("select.count", { count: selection.size })}
      </p>
      <CapChips cap={cap} roster={roster} selection={selection} />
      <MowReminder mows={mowsAvailable} onShow={onShowMows} />
      {block ? (
        <BlockReason block={block} className="flex-1 text-sm" id={reasonId} />
      ) : (
        <span className="flex-1" />
      )}
      <Button onClick={onClear} variant="ghost">
        {t("select.clear")}
      </Button>
      <Button
        aria-describedby={describedBy}
        disabled={off}
        onClick={onLogDetails}
        variant="outline"
      >
        <FilePen data-icon="inline-start" />
        {t("select.logDetails")}
      </Button>
      <Button
        aria-describedby={describedBy}
        disabled={off}
        onClick={() => onQuickLog("lost")}
        variant="destructive"
      >
        <Skull data-icon="inline-start" />
        {t("select.lost")}
      </Button>
      <Button
        aria-describedby={describedBy}
        disabled={off}
        onClick={() => onQuickLog("won")}
      >
        <Trophy data-icon="inline-start" />
        {t("select.won")}
      </Button>
    </FloatingBar>
  )
}
