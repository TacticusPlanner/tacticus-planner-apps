import { Link } from "react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"
import { gameModeTokenIcon } from "@workspace/game-catalog"

import { formatEventCountdown } from "@/shared/lib"
import { EntityIcon, TruncatedText } from "@/shared/ui"

import { useHomeEventName } from "../../model/events/use-home-event-name"
import { useHomeItemTap } from "../../model/use-home-analytics"
import type { HomeGuildCard as HomeGuildCardData } from "../../model/use-home-guild"
import { HomeEventVisual } from "../events/home-event-visual"
import { HomeSectionHeading } from "./home-carousel"

const ROW_CLASS =
  "flex min-h-16 items-center gap-3 p-3 outline-hidden interactive-surface focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"

/** The phone Home's Guild card: a Guild Raid row and a Guild War row, each only with data. */
export function HomeGuildCard({ card }: { card: HomeGuildCardData }) {
  const { t, i18n } = useTranslation("common")
  const tap = useHomeItemTap()
  const eventName = useHomeEventName()
  const { raid, war } = card

  return (
    <section
      aria-labelledby="home-guild-heading"
      className="flex flex-col gap-2"
      data-testid="home-guild"
    >
      <HomeSectionHeading
        action={
          <Button
            asChild
            className="-mr-2 text-muted-foreground"
            size="sm"
            variant="ghost"
          >
            <Link
              data-testid="home-guild-members"
              onClick={() => tap("guild", "members")}
              to="/guild/members"
            >
              {t("guild.tabs.members")}
            </Link>
          </Button>
        }
        id="home-guild-heading"
        title={t("nav.guild")}
      />
      <div className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-card">
        {raid ? (
          <Link
            className={ROW_CLASS}
            data-testid="home-guild-raid"
            onClick={() => tap("guild", "guildRaid", 0)}
            to="/dailies/guild-raids"
          >
            <EntityIcon
              alt=""
              className="shrink-0"
              size="icon-xl"
              src={gameModeTokenIcon("guildRaid")}
            />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium">
                {t("home.tokens.labels.guildRaid")}
              </span>
              <span className="truncate text-xs text-muted-foreground tabular-nums">
                {t("home.phone.guildRaidTokens", {
                  tokens: `${raid.tokens.current}/${raid.tokens.max}`,
                  bombs: `${raid.bombs.current}/${raid.bombs.max}`,
                })}
              </span>
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-icon-sm shrink-0 text-muted-foreground"
            />
          </Link>
        ) : null}
        {war ? (
          <Link
            className={ROW_CLASS}
            data-live={war.live}
            data-testid="home-guild-war"
            onClick={() => tap("guild", "guildWar", raid ? 1 : 0)}
            to={war.destination}
          >
            <HomeEventVisual row={war} size="icon-xl" />
            <span className="flex min-w-0 flex-1 flex-col">
              <TruncatedText className="font-medium">
                {eventName(war)}
              </TruncatedText>
              <span className="truncate text-xs text-muted-foreground tabular-nums">
                {war.live
                  ? t("home.phone.liveEndsIn", {
                      when: formatEventCountdown(
                        war.endMs,
                        card.nowMs,
                        i18n.language,
                        { withHours: true }
                      ),
                    })
                  : t("home.events.startsIn", {
                      when: formatEventCountdown(
                        war.startMs,
                        card.nowMs,
                        i18n.language,
                        { withHours: true }
                      ),
                    })}
              </span>
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-icon-sm shrink-0 text-muted-foreground"
            />
          </Link>
        ) : null}
      </div>
    </section>
  )
}
