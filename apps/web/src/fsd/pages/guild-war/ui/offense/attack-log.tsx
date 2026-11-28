import { useTranslation } from "react-i18next"
import { ScrollText } from "lucide-react"
import { Button } from "@workspace/ui/components/button"

import type { GuildWarSeason } from "../../lib/season"
import type { GuildWar, GuildWarAttack } from "../../model/types"
import { AttackActions } from "../attack-actions"
import { AttackRow } from "../attack-row"

/** What an attack row can do: Attack again, Edit and Delete (Delete asks first). Every Delete waits
 *  while one is in flight, so two never race. */
interface AttackRowHandlers {
  season: GuildWarSeason | undefined
  deleting: boolean
  onRepeat: (attack: GuildWarAttack) => void
  onEdit: (attack: GuildWarAttack) => void
  onDelete: (attack: GuildWarAttack) => void
}

/** Attacks as rows, in the order given, each with its actions. */
function AttackRows({
  attacks,
  season,
  deleting,
  onRepeat,
  onEdit,
  onDelete,
}: AttackRowHandlers & { attacks: readonly GuildWarAttack[] }) {
  const { i18n } = useTranslation("guildWar")
  return (
    <ol className="flex flex-col gap-2">
      {attacks.map((attack) => (
        <AttackRow
          actions={
            <AttackActions
              deleting={deleting}
              onDelete={() => onDelete(attack)}
              onEdit={() => onEdit(attack)}
              onRepeat={() => onRepeat(attack)}
            />
          }
          attack={attack}
          key={attack.id}
          locale={i18n.language}
          season={season}
        />
      ))}
    </ol>
  )
}

/** The current war's attacks, newest first, each with Attack again, Edit and Delete. */
export function AttackLog({
  war,
  ...handlers
}: AttackRowHandlers & { war: GuildWar }) {
  const { t } = useTranslation("guildWar")
  return (
    <section
      aria-labelledby="guild-war-log-heading"
      className="flex scroll-mt-4 flex-col gap-2"
      id="guild-war-attack-log"
      data-testid="guild-war-attack-log"
    >
      <h2 className="text-sm font-medium" id="guild-war-log-heading">
        {t("attackLog.heading")}
      </h2>
      <AttackRows attacks={war.attacks.toReversed()} {...handlers} />
    </section>
  )
}

/** How many of the newest attacks show under the summary. */
const RECENT_ATTACKS = 2

/** The war's newest attacks under the summary, so the last result (and Attack again) is in reach
 *  without scrolling past the units; All attacks (N) jumps to the full log at the foot of the page. */
export function RecentAttacks({
  war,
  onShowAll,
  ...handlers
}: AttackRowHandlers & { war: GuildWar; onShowAll: () => void }) {
  const { t } = useTranslation("guildWar")
  if (war.attacks.length === 0) return null
  return (
    <section
      aria-labelledby="guild-war-recent-heading"
      className="flex flex-col gap-2"
      data-testid="guild-war-recent"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium" id="guild-war-recent-heading">
          {t("recent.heading")}
        </h2>
        <Button
          data-testid="guild-war-show-log"
          onClick={onShowAll}
          variant="ghost"
        >
          <ScrollText data-icon="inline-start" />
          {t("recent.seeAll", { count: war.attacks.length })}
        </Button>
      </div>
      <AttackRows
        attacks={war.attacks.slice(-RECENT_ATTACKS).toReversed()}
        {...handlers}
      />
    </section>
  )
}
