import { useTranslation } from "react-i18next"
import { Flag, MoreHorizontal } from "lucide-react"
import { guildWarTokenIcon } from "@workspace/game-catalog"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

import { EntityIcon } from "@/shared/ui"

import { maxAttempts } from "../../lib/season"
import { useGuildWarContext } from "../../model/guild-war-context"
import { unloggedAttacks, warResults } from "../../model/offense-mode"

/** Start new war: a plain button once every token is used (the war looks finished), else tucked in
 *  a "More war actions" menu, so it is never taken for logging an attack. */
function StartWarAction({
  finished,
  disabled,
  onStart,
}: {
  finished: boolean
  disabled: boolean
  onStart: () => void
}) {
  const { t } = useTranslation("guildWar")
  if (finished) {
    return (
      <Button disabled={disabled} onClick={onStart} variant="outline">
        <Flag data-icon="inline-start" />
        {t("startWar.action")}
      </Button>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={t("summary.moreActions")}
          data-testid="guild-war-more-actions"
          size="icon"
          variant="ghost"
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={disabled} onSelect={onStart}>
          <Flag />
          {t("startWar.action")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The war at a glance: tokens used of the season's attempts and attacks won and lost, with Start
 *  new war at the corner (see `StartWarAction`). In Auto (`auto`) the counts are the game's: every
 *  token not won counts as lost, attacks the log lacks are counted, and Start new war is hidden
 *  (the next war starts from the game file). */
export function WarSummary({
  children,
  startDisabled,
  onStartWar,
  auto = false,
}: {
  children?: React.ReactNode
  startDisabled: boolean
  onStartWar: () => void
  auto?: boolean
}) {
  const { t } = useTranslation("guildWar")
  const { war, season } = useGuildWarContext()
  const { won, lost } = warResults(war, auto)
  const unlogged = auto ? unloggedAttacks(war) : 0
  const max = maxAttempts(season)
  const used = war?.tokensUsed ?? 0
  return (
    <div
      className="flex items-start gap-3 rounded-xl border bg-card p-4"
      data-testid="guild-war-summary"
    >
      <dl className="flex flex-1 flex-wrap items-start gap-x-8 gap-y-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">
            {t("summary.tokens")}
          </dt>
          <dd className="flex items-center gap-1.5 text-xl font-semibold tabular-nums">
            <EntityIcon alt="" size="icon" src={guildWarTokenIcon()} />
            {t("summary.tokensValue", { used, max })}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted-foreground">
            {t("summary.results")}
          </dt>
          <dd className="text-xl font-semibold tabular-nums">
            {t("summary.resultsValue", { won, lost })}
          </dd>
          {unlogged > 0 ? (
            <dd
              className="text-xs text-muted-foreground"
              data-testid="guild-war-unlogged"
            >
              {t("summary.unlogged", { count: unlogged })}
            </dd>
          ) : null}
        </div>
        {children}
      </dl>
      {war && !auto ? (
        <StartWarAction
          disabled={startDisabled}
          finished={max > 0 && used >= max}
          onStart={onStartWar}
        />
      ) : null}
    </div>
  )
}
