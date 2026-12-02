import { useTranslation } from "react-i18next"
import { Check, Lock, X } from "lucide-react"

import type { RaidAccessFlags } from "@/entities/guild-raid/performance"
import type { GuildRaidPrivacy } from "@/entities/guild-raid/setting"
import { HintTrigger } from "@/shared/ui"

type LineKey =
  | "everything"
  | "totalsAndAverages"
  | "ownHits"
  | "othersHits"
  | "othersNames"
  | "rareTeams"
  | "allTeams"
  | "ownHitsUntilConfirmed"
  | "averagesToCompare"
  | "totalsAndBest"
  | "nothing"

type Line = { shown: boolean; key: LineKey }

/** What each level shows and hides; names and rare teams follow the guild's privacy settings. */
const linesFor = (
  level: RaidAccessFlags["level"],
  privacy: GuildRaidPrivacy
): readonly Line[] =>
  level === "ownAndTotals"
    ? [
        { shown: true, key: "totalsAndAverages" },
        { shown: true, key: "ownHits" },
        { shown: false, key: "othersHits" },
        { shown: privacy.showNames, key: "othersNames" },
        privacy.teamMinimumPlayers > 1
          ? { shown: false, key: "rareTeams" }
          : { shown: true, key: "allTeams" },
      ]
    : lines[level]

const lines: Record<
  Exclude<RaidAccessFlags["level"], "ownAndTotals">,
  readonly Line[]
> = {
  wholeGuild: [{ shown: true, key: "everything" }],
  totalsUnconfirmed: [
    { shown: true, key: "totalsAndAverages" },
    { shown: false, key: "ownHitsUntilConfirmed" },
    { shown: false, key: "othersHits" },
  ],
  ownOnly: [
    { shown: true, key: "ownHits" },
    { shown: true, key: "averagesToCompare" },
    { shown: false, key: "totalsAndBest" },
    { shown: false, key: "othersHits" },
  ],
  none: [{ shown: false, key: "nothing" }],
}

/**
 * The caller's access under the toolbar: the level's title, with "What you can see" opening what is
 * shown and hidden and who decides it.
 */
export function AccessNotice({
  flags,
  isLeader,
  privacy,
}: {
  flags: RaidAccessFlags
  isLeader: boolean
  privacy: GuildRaidPrivacy
}) {
  const { t } = useTranslation("guildPerformance")
  const level = flags.level
  const footer = isLeader
    ? t("access.footer.leader")
    : level === "totalsUnconfirmed"
      ? t("access.footer.unconfirmed")
      : level === "none"
        ? t("access.footer.none")
        : t("access.footer.setByLeaders")

  return (
    <div
      className="flex flex-wrap items-center gap-2 text-sm"
      data-testid="gp-access"
    >
      {level === "wholeGuild" ? null : (
        <Lock aria-hidden className="size-icon-sm text-muted-foreground" />
      )}
      <span className="font-medium">{t(`access.title.${level}`)}</span>
      <HintTrigger
        className="text-muted-foreground underline underline-offset-2"
        hint={
          <div className="flex flex-col gap-1">
            {linesFor(level, privacy).map((line) => (
              <span className="flex items-center gap-1.5" key={line.key}>
                {line.shown ? (
                  <Check aria-hidden className="size-icon-sm text-band-above" />
                ) : (
                  <X aria-hidden className="size-icon-sm text-band-below" />
                )}
                {t(`access.line.${line.key}`, {
                  minimum: privacy.teamMinimumPlayers,
                })}
              </span>
            ))}
            <span className="text-muted-foreground">{footer}</span>
          </div>
        }
        label={t("access.whatYouCanSee")}
      >
        {t("access.whatYouCanSee")}
      </HintTrigger>
    </div>
  )
}
