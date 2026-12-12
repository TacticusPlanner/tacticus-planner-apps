import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { characterIcon } from "@workspace/game-catalog"
import type { UpgradeId } from "@workspace/game-domain"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@workspace/ui/components/toggle-group"
import { cn } from "@workspace/ui/lib/utils"

import { unitLibraryPath } from "@/entities/unit"
import { useNumberFormat } from "@/shared/lib"
import type { ReadState } from "@/shared/lib"
import {
  CountBadge,
  EntityIcon,
  LocalReadFailure,
  RankBadge,
  TruncatedText,
} from "@/shared/ui"
import { useUnitName } from "@/shared/unit-name"

import { usedByEntries } from "../lib/used-by-entries"
import type { UsedByEntry, UsedByMode } from "../lib/used-by-entries"
import { useUpgradeUsers } from "../model/use-upgrade-users"
import type { UpgradeUsersData } from "../model/use-upgrade-users"

/** Rows shown before "Show N more". */
const ROW_LIMIT = 12

/**
 * The characters whose rank-ups use a material, directly or inside a crafted upgrade: a row per
 * character with the ranks that use it and how many they take, soonest need first. With a synced
 * roster it opens on "Still needed": owned characters that have not yet filled those slots, counting
 * only what is left; "All characters" lists every character, unowned ones muted. Each row opens the
 * character's Library page.
 */
export function UpgradeUsedBySection({
  materialId,
  className,
}: {
  materialId: UpgradeId
  className?: string
}) {
  const { t, i18n } = useTranslation("inventory")
  const read = useUpgradeUsers(materialId)
  const unitName = useUnitName()
  const [mode, setMode] = useState<UsedByMode>("needed")

  const ready = read.status === "ready" ? read.data : undefined
  const owned = ready?.owned ?? null
  // Without a roster there is nothing to filter on: list every character.
  const shownMode: UsedByMode = owned ? mode : "all"
  const entries = ready
    ? usedByEntries(
        ready.users,
        shownMode,
        owned,
        (id) => unitName("Character", id),
        (a, b) => a.localeCompare(b, i18n.language)
      )
    : undefined

  return (
    <section
      aria-labelledby="upgrade-used-by-title"
      className={cn("flex flex-col gap-3", className)}
      data-testid="upgrade-used-by"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          className="flex items-center gap-1.5 text-sm font-semibold"
          id="upgrade-used-by-title"
        >
          {t("upgrades.usedBy.title")}
          {entries ? (
            <CountBadge count={entries.length} testId="upgrade-used-by-count" />
          ) : null}
        </h3>
        {owned ? (
          <ToggleGroup
            aria-label={t("upgrades.usedBy.show")}
            data-testid="upgrade-used-by-mode"
            onValueChange={(value) => {
              if (value === "needed" || value === "all") setMode(value)
            }}
            size="sm"
            spacing={0}
            type="single"
            value={mode}
            variant="outline"
          >
            <ToggleGroupItem className="px-2" value="needed">
              {t("upgrades.usedBy.needed")}
            </ToggleGroupItem>
            <ToggleGroupItem className="px-2" value="all">
              {t("upgrades.usedBy.all")}
            </ToggleGroupItem>
          </ToggleGroup>
        ) : null}
      </div>

      <UsedByBody
        // A new list (another material or mode) starts collapsed again.
        key={`${materialId}-${shownMode}`}
        entries={entries}
        read={read}
        shownMode={shownMode}
      />
    </section>
  )
}

/** The list under the header: a skeleton while the catalog and roster are read, a retry when a
 *  read failed, the rows, or what is missing. */
function UsedByBody({
  read,
  entries,
  shownMode,
}: {
  read: ReadState<UpgradeUsersData>
  entries: UsedByEntry[] | undefined
  shownMode: UsedByMode
}) {
  const { t } = useTranslation("inventory")
  const [expanded, setExpanded] = useState(false)
  if (read.status === "loading") {
    return (
      <div className="flex flex-col gap-2" role="status">
        <span className="sr-only">{t("upgrades.usedBy.loading")}</span>
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    )
  }
  if (read.status === "error") return <LocalReadFailure retry={read.retry} />
  if (!entries || entries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {shownMode === "needed"
          ? t("upgrades.usedBy.noneNeeded")
          : t("upgrades.usedBy.none")}
      </p>
    )
  }
  // One over the limit shows whole: "Show 1 more" saves no room.
  const shown =
    expanded || entries.length <= ROW_LIMIT + 1
      ? entries
      : entries.slice(0, ROW_LIMIT)
  const hidden = entries.length - shown.length
  return (
    <div className="flex flex-col gap-1">
      <ul className="flex flex-col divide-y rounded-lg border">
        {shown.map((entry) => (
          <li key={entry.characterId}>
            <CharacterRow entry={entry} />
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <Button
          className="self-start"
          onClick={() => setExpanded(true)}
          size="sm"
          variant="ghost"
        >
          {t("upgrades.usedBy.showMore", { count: hidden })}
        </Button>
      ) : null}
    </div>
  )
}

/** A character, the ranks that use the material ("Bronze III – Gold I" as rank icons) and how many. */
function CharacterRow({ entry }: { entry: UsedByEntry }) {
  const { t } = useTranslation(["inventory", "progression"])
  const format = useNumberFormat()
  const amount = format.format(entry.amount)
  const rankName = (rank: UsedByEntry["firstRank"]) =>
    t(`progression:ranks.${rank}`, { defaultValue: rank })
  const ranks =
    entry.firstRank === entry.lastRank
      ? rankName(entry.firstRank)
      : t("upgrades.usedBy.rankRange", {
          from: rankName(entry.firstRank),
          to: rankName(entry.lastRank),
        })
  return (
    <Link
      aria-label={t(
        entry.owned !== false
          ? "upgrades.usedBy.rowLabel"
          : "upgrades.usedBy.rowLabelUnowned",
        { name: entry.name, ranks, amount }
      )}
      className="flex min-w-0 items-center gap-2 interactive-surface px-2 py-1.5 text-sm"
      data-owned={entry.owned ?? undefined}
      data-testid="upgrade-used-by-character"
      to={unitLibraryPath("character", entry.characterId)}
    >
      <EntityIcon
        alt=""
        className={cn(
          "shrink-0 rounded-full",
          entry.owned === false && "opacity-60"
        )}
        size="portrait-sm"
        src={characterIcon(entry.characterId)}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <TruncatedText className="min-w-0 font-medium">
          {entry.name}
        </TruncatedText>
        {entry.owned === false ? (
          <span className="text-xs text-muted-foreground">
            {t("upgrades.usedBy.notOwned")}
          </span>
        ) : null}
      </span>
      <span aria-hidden className="flex shrink-0 items-center gap-0.5">
        <RankBadge rank={entry.firstRank} showLabel={false} />
        {entry.firstRank === entry.lastRank ? null : (
          <>
            <span className="text-muted-foreground">–</span>
            <RankBadge rank={entry.lastRank} showLabel={false} />
          </>
        )}
      </span>
      <span className="w-12 shrink-0 text-end text-muted-foreground tabular-nums">
        ×{amount}
      </span>
    </Link>
  )
}
