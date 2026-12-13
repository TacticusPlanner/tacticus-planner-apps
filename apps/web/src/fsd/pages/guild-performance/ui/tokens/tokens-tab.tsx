import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Alert, AlertDescription } from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { guildQueries } from "@/entities/guild"
import { guildRaidPerformanceQueries } from "@/entities/guild-raid/performance"
import {
  DEFAULT_GUILD_TOKENS,
  guildRaidSettingsKeys,
  guildRaidSettingsQueries,
} from "@/entities/guild-raid/setting"
import { apiIssue } from "@/shared/api"
import { useNow } from "@/shared/lib"

import { usePerformanceContext } from "../../model/performance-context"
import {
  nextTokensSort,
  sortTokensRows,
  tokensView,
} from "../../model/tokens-view"
import type { TokensSort } from "../../model/tokens-view"
import { useLoadOlderSeasons } from "../../model/use-load-older-seasons"
import { useTokensView } from "../../model/use-tokens-view"
import { LoadFailure, NoSeasonYet } from "../performance-states"
import { TokensCards } from "./tokens-cards"
import { TokensSettingsBar } from "./tokens-settings-bar"
import { TokensTable } from "./tokens-table"

/** The page reacts to the guild hiding Tokens since the settings were read. */
const PAGE_HIDDEN = "guildRaidPageHidden"

/**
 * Guild Raid › Tokens (spec: guild-performance-tokens): who spent their tokens and bombs each season. It reads its own
 * data across seasons and ignores the shell's season and filters; the shell greys those out and keeps the URL.
 */
export function TokensTab() {
  const { t } = useTranslation("guildPerformance")
  const { flags, locale, summary } = usePerformanceContext()
  const queryClient = useQueryClient()
  const isMobile = useIsMobile()
  const now = useNow(60_000)
  const guild = useQuery(guildQueries.current()).data
  const settingsQuery = useQuery(guildRaidSettingsQueries.settings())
  const guildTokens = settingsQuery.data?.tokens ?? DEFAULT_GUILD_TOKENS
  const personal = useTokensView(guildTokens)
  const [sort, setSort] = useState<TokensSort>({ by: "label" })
  const query = useQuery(guildRaidPerformanceQueries.tokens())
  const older = useLoadOlderSeasons({
    seasons: summary.seasons,
    enabled: !flags.noAccess,
  })

  const hidden = apiIssue(query.error, PAGE_HIDDEN) !== null
  useEffect(() => {
    // Read the settings again: the layout then sends the caller to their first visible page.
    if (hidden) {
      void queryClient.invalidateQueries({
        queryKey: guildRaidSettingsKeys.settings(),
      })
    }
  }, [hidden, queryClient])

  // The settings read again failed: nothing will send the caller on, so offer a retry.
  const stuck = hidden && settingsQuery.isError && !settingsQuery.isFetching
  if (query.isPending || (hidden && !stuck)) {
    return <TokensSkeleton mobile={isMobile} />
  }
  if (stuck) {
    return (
      <LoadFailure
        retry={() => {
          void settingsQuery.refetch()
          void query.refetch()
        }}
        season={null}
      />
    )
  }
  if (query.isError) {
    return <LoadFailure retry={() => void query.refetch()} season={null} />
  }
  if (query.data.seasons.length === 0) {
    const registered = guild?.state === "registered" ? guild.guild : null
    return (
      <NoSeasonYet
        guildName={registered ? `[${registered.tag}] ${registered.name}` : ""}
      />
    )
  }

  const view = tokensView(query.data, personal.bands, personal.colourBy, now)
  const rows = sortTokensRows(view.rows, sort)
  const noRow =
    !flags.seesOthers && !flags.isUnconfirmed && view.rows.length === 0
  // A season can show as a placeholder until its load's tokens read lands.
  const pending = older.pending.filter((season) =>
    view.columns.every((column) => column.season !== season)
  )

  return (
    <div className="flex flex-col gap-4" data-testid="tokens-tab">
      <TokensSettingsBar
        bands={view.bands}
        canSetBands={personal.canSetBands}
        colourBy={personal.colourBy}
        legend={view.legend}
        maxTokens={view.maxTokens}
        onBandsChange={personal.setBands}
        onClearOwnBands={personal.clearOwnBands}
        onColourByChange={personal.setColourBy}
        ownBands={personal.bands.own}
      />
      {older.failed ? (
        <Alert data-testid="tokens-older-failed" variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            <span>{t("tokens.olderFailed")}</span>
            <Button onClick={older.retry} size="sm" variant="outline">
              {t("state.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {noRow ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="tokens-no-row"
        >
          {t("tokens.noRow")}
        </p>
      ) : null}
      {isMobile ? (
        <TokensCards locale={locale} pending={pending} view={view} />
      ) : (
        <>
          {(["tokens", "bombs"] as const).map((kind) => (
            <TokensTable
              key={kind}
              kind={kind}
              locale={locale}
              onSort={(column) => setSort(nextTokensSort(sort, column, kind))}
              pending={pending}
              rows={rows}
              sort={sort}
              view={view}
            />
          ))}
        </>
      )}
    </div>
  )
}

function TokensSkeleton({ mobile }: { mobile: boolean }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <div
      aria-busy="true"
      aria-label={t("state.loading")}
      className="flex flex-col gap-4"
      data-testid="tokens-skeleton"
      role="status"
    >
      <Skeleton className="h-12 w-full" />
      {mobile ? (
        Array.from({ length: 4 }, (_, index) => (
          <Skeleton className="h-24 w-full" key={index} />
        ))
      ) : (
        <>
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </>
      )}
    </div>
  )
}
