import { useTranslation } from "react-i18next"

import type { LegendaryEventLaneId } from "@/entities/legendary-event"
import { ErrorAlert } from "@/shared/ui"

import { BattleMap } from "./battle-map"
import { BattleHeader, BattleWaves } from "./battle-waves"
import type { BattlePreviewViewModel } from "../../../model/legendary-event/battles/battles.view-model"

/** One battle's preview: its header, map and waves (the map beside the waves on desktop). The
 *  battle info dialog draws it. */
export function BattlePreview({
  laneId,
  battle,
  retryNpcs,
  isMobile,
  killPoints,
}: {
  laneId: LegendaryEventLaneId
  battle: BattlePreviewViewModel
  retryNpcs: (() => void) | undefined
  isMobile: boolean
  killPoints?: number
}) {
  const { t } = useTranslation("legendaryEvents")
  const map = (
    <BattleMap
      alt={t("battles.map.alt", {
        lane: t(`lanes.${laneId}`),
        number: battle.number,
      })}
      isMobile={isMobile}
      mapId={battle.mapId}
      spawnPointsSet={battle.spawnPointsSet}
    />
  )
  return (
    <>
      <BattleHeader battle={battle} killPoints={killPoints} />
      {retryNpcs ? (
        <ErrorAlert
          onRetry={retryNpcs}
          retryLabel={t("hub.retry")}
          testId="battles-npcs-error"
        >
          {t("battles.npcsError")}
        </ErrorAlert>
      ) : null}
      {isMobile ? (
        <>
          {map}
          <BattleWaves battle={battle} isMobile />
        </>
      ) : (
        <div className="flex min-w-0 items-start gap-4">
          {map}
          <div className="min-w-0 flex-1">
            <BattleWaves battle={battle} isMobile={false} />
          </div>
        </div>
      )}
    </>
  )
}
