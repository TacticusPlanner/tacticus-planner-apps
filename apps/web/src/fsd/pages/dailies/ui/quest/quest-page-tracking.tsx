import type { ReactNode } from "react"

import { QuestScoreTable, QuestTrackingSection } from "@/features/quest-event"
import type { QuestBattle, QuestScoring } from "@/features/quest-event"

type ScoreTableProps = Parameters<typeof QuestScoreTable>[0]
type EditActions = NonNullable<ScoreTableProps["actions"]> & {
  setBundle: (next: boolean) => void
}

/**
 * The Quest page's manual tracking section (Quest rework, item 6), wired to the page's progress: a
 * browsed quest has none; only a running or claimable quest takes input; the notice shows while the
 * quest runs.
 */
export function QuestPageTracking({
  browsing,
  editable,
  live,
  opensAt,
  bundle,
  bundlePerMedal,
  actions,
  battles,
  entries,
  score,
  scoring,
  onSelect,
  summary,
  tokens,
}: {
  browsing: boolean
  editable: boolean
  live: boolean
  opensAt: string | null
  bundle: boolean
  bundlePerMedal: number
  actions: EditActions
  battles: readonly QuestBattle[]
  entries: ScoreTableProps["entries"]
  score: ScoreTableProps["score"] | null
  scoring: QuestScoring
  onSelect: (battle: number) => void
  summary: ReactNode
  tokens: ReactNode
}) {
  if (browsing) return null
  return (
    <QuestTrackingSection
      bundle={bundle}
      bundlePerMedal={bundlePerMedal}
      live={live}
      onBundleChange={editable ? actions.setBundle : null}
      opensAt={opensAt}
      scores={
        score ? (
          <QuestScoreTable
            actions={editable ? actions : null}
            battles={battles}
            entries={entries}
            onSelect={onSelect}
            score={score}
            scoring={scoring}
          />
        ) : null
      }
      summary={summary}
      tokens={tokens}
    />
  )
}
