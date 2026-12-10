import { useTranslation } from "react-i18next"

import { InfoPopover } from "@/shared/ui"

import type { ChartKind } from "../../model/performance-view"

/** "About PI": what the Performance Index compares, an example, and that it follows the filters. */
export function PiInfo({ testId }: { testId?: string }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <InfoPopover data-testid={testId} label={t("explain.pi.title")}>
      <p>{t("explain.pi.what")}</p>
      <p>{t("explain.pi.example")}</p>
      <p>{t("explain.pi.filters")}</p>
    </InfoPopover>
  )
}

/** "About fair share": an even split of the guild's damage, and why to read it beside PI. */
export function FairShareInfo({ testId }: { testId?: string }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <InfoPopover data-testid={testId} label={t("explain.fairShare.title")}>
      <p>{t("explain.fairShare.what")}</p>
      <p>{t("explain.fairShare.example")}</p>
      <p>{t("explain.fairShare.compare")}</p>
    </InfoPopover>
  )
}

/** "About average damage": the player's damage per hit against the guild's, and how it differs from PI. */
export function AverageInfo({ testId }: { testId?: string }) {
  const { t } = useTranslation("guildPerformance")
  return (
    <InfoPopover data-testid={testId} label={t("explain.average.title")}>
      <p>{t("explain.average.what")}</p>
      <p>{t("explain.average.example")}</p>
      <p>{t("explain.average.compare")}</p>
    </InfoPopover>
  )
}

/** The explanation beside a chart's baseline: PI, average and fair share; max % needs none. */
export function ChartInfo({ kind }: { kind: ChartKind }) {
  switch (kind) {
    case "pi":
      return <PiInfo testId="performance-chart-pi-info" />
    case "average":
      return <AverageInfo testId="performance-average-info" />
    case "total":
      return <FairShareInfo testId="performance-fair-share-info" />
    case "max":
      return null
  }
}
