import { useTranslation } from "react-i18next"
import { ScrollText } from "lucide-react"
import { Button } from "@workspace/ui/components/button"

import type { GuildWarSeason } from "../../lib/season"
import { attackChains, attackKills } from "../../model/attack-chains"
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

/** Attacks as rows, in the order given, each with its actions. `war` holds every attack of the
 *  war, for the Health enemies started on. */
function AttackRows({
  attacks,
  war,
  season,
  deleting,
  onRepeat,
  onEdit,
  onDelete,
}: AttackRowHandlers & {
  attacks: readonly GuildWarAttack[]
  war: readonly GuildWarAttack[]
}) {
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
          attacks={war}
          key={attack.id}
          locale={i18n.language}
          season={season}
        />
      ))}
    </ol>
  )
}

/** "Lost, 1 killed, then Won": how the attacks on one group of defenders went, in order. */
function chainSummary(
  chain: readonly GuildWarAttack[],
  t: ReturnType<typeof useTranslation<"guildWar">>["t"]
): string {
  return chain
    .map((attack) => {
      const result =
        attack.result === "won"
          ? t("attack.won")
          : attack.result === "lost"
            ? t("attack.lost")
            : t("attack.noResult")
      const kills = attackKills(attack)
      return kills > 0
        ? t("attackLog.chainKills", { result, count: kills })
        : result
    })
    .join(t("attackLog.chainThen"))
}

/** Attacks on one group of defenders: the story in one line, then each attack, oldest first. */
function AttackChain({
  chain,
  ...props
}: AttackRowHandlers & {
  chain: readonly GuildWarAttack[]
  war: readonly GuildWarAttack[]
}) {
  const { t } = useTranslation("guildWar")
  return (
    <li
      className="flex flex-col gap-2 rounded-xl border border-dashed p-2"
      data-testid="guild-war-attack-chain"
    >
      <p className="px-1 text-sm font-medium">{chainSummary(chain, t)}</p>
      <AttackRows attacks={chain} {...props} />
    </li>
  )
}

/** The current war's attacks, newest first, each with Attack again, Edit and Delete; attacks on
 *  the same defenders (Attack again) group together with how they went. */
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
      <ol className="flex flex-col gap-2">
        {attackChains(war.attacks).map((chain) =>
          chain.length > 1 ? (
            <AttackChain
              chain={chain}
              key={chain[0]?.id}
              war={war.attacks}
              {...handlers}
            />
          ) : (
            <li className="contents" key={chain[0]?.id}>
              <AttackRows attacks={chain} war={war.attacks} {...handlers} />
            </li>
          )
        )}
      </ol>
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
        war={war.attacks}
        {...handlers}
      />
    </section>
  )
}
