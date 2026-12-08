import { useTranslation } from "react-i18next"
import { rankIcon } from "@workspace/game-catalog"
import type { Rank } from "@workspace/game-domain"

import { EntityIcon } from "@/shared/ui"

import { RANK_SHADING_METALS } from "../lib/rank-shading-metals"
import { chipRankTone } from "../lib/chip-rank-tone"

/** What the rank shading on unit chips and leaderboard rank cells means: one swatch per metal, in
 *  the chip's own tint, with that metal's rank icon and name (LE audit 3 O1). */
export function RankShadingLegend() {
  const { t } = useTranslation("legendaryEvents")
  return (
    <ul
      aria-label={t("rankShading.title")}
      className="grid grid-cols-2 gap-1"
      data-testid="rank-shading-legend"
    >
      {RANK_SHADING_METALS.map((metal) => {
        const rank = `${metal.rank}2` as Rank
        return (
          <li
            className="flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-xs text-foreground"
            key={metal.key}
            style={chipRankTone(rank)}
          >
            <EntityIcon alt="" size="icon" src={rankIcon(rank)} />
            {t(`rankShading.metals.${metal.key}`)}
          </li>
        )
      })}
    </ul>
  )
}
