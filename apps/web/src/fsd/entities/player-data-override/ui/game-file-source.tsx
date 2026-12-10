import { useQuery } from "@tanstack/react-query"
import { FileCheck } from "lucide-react"
import { useTranslation } from "react-i18next"

import { isTacticusLinkEnabled } from "@/shared/config"
import { formatRelativeTime, useNow } from "@/shared/lib"

import { linkSyncQueries } from "../api/link-sync.queries"
import { gameFileSyncedAt } from "../model/game-file-source"
import type { GameFileSection } from "../model/game-file-source"

/**
 * "From your game file, 2 hours ago" under a view whose values the last Tacticus Planner Link sync
 * wrote. Renders nothing without the Link flag, for guests, or before the first sync of `section`.
 */
export function GameFileSource({
  section,
  enabled = true,
}: {
  section: GameFileSection
  /** False for guests: the sync state is per profile. */
  enabled?: boolean
}) {
  if (!isTacticusLinkEnabled || !enabled) return null
  return <GameFileSourceLine section={section} />
}

function GameFileSourceLine({ section }: { section: GameFileSection }) {
  const { t, i18n } = useTranslation()
  const nowMs = useNow(60_000)
  const { data } = useQuery(linkSyncQueries.current())
  const when = formatRelativeTime(
    gameFileSyncedAt(data, section),
    i18n.language,
    nowMs
  )
  if (!when) return null
  return (
    <p
      className="flex items-center gap-1.5 text-sm text-muted-foreground"
      data-testid={`game-file-source-${section}`}
    >
      <FileCheck aria-hidden="true" className="size-icon shrink-0" />
      {t("link.source", { when })}
    </p>
  )
}
