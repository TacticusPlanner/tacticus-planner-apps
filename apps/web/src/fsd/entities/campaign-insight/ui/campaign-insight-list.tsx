import { Info } from "lucide-react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { Pressable } from "@workspace/ui/components/pressable"
import { campaignDescriptor, campaignIcon } from "@workspace/game-catalog"
import type { GameIcon } from "@workspace/game-catalog"
import { rarityRank } from "@workspace/game-domain"
import type { Rarity, UpgradeId } from "@workspace/game-domain"

import { useCampaignDisplay, firstDifference } from "@/shared/lib"
import { EntityIcon, LocationChips, UpgradeIcon } from "@/shared/ui"

import type {
  CampaignInsight,
  CampaignInsightContribution,
} from "../model/campaign-insights"

export type CampaignInsightResource = {
  id: string
  label: string
  rarity?: Rarity
  crafted?: boolean
}

export function CampaignInsightList<TId extends string>({
  label,
  insights,
  resourceById,
  renderFooter,
  renderSummary,
  hint,
}: {
  label: string
  insights: CampaignInsight<TId>[]
  resourceById: ReadonlyMap<TId, CampaignInsightResource>
  renderFooter?: (insight: CampaignInsight<TId>) => ReactNode
  /** Replaces the raw usefulness score on each row (pass `hint` to explain what it shows). */
  renderSummary?: (insight: CampaignInsight<TId>) => ReactNode
  /** The info tooltip; defaults to the usefulness-score explanation. */
  hint?: string
}) {
  const { t } = useTranslation()
  const { shortLabel, tierCode } = useCampaignDisplay()
  if (insights.length === 0) return null

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">{label}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <Pressable
              variant="art"
              aria-label={hint ?? t("unitLookup.usefulnessScoreHint")}
              className="text-muted-foreground hover:text-foreground"
            >
              <Info className="size-icon-sm" />
            </Pressable>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            {hint ?? t("unitLookup.usefulnessScoreHint")}
          </TooltipContent>
        </Tooltip>
      </div>
      <Accordion type="multiple">
        {insights.map((insight, index) => (
          <AccordionItem key={insight.id} value={insight.id}>
            <AccordionTrigger className="items-center py-2 text-sm hover:no-underline">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="w-4 shrink-0 text-center text-xs text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <EntityIcon
                  size="icon"
                  src={insight.icon}
                  alt=""
                  className="shrink-0"
                />
                {renderSummary ? (
                  // Name above the summary on a narrow row, so neither is cut off; side by side
                  // from `sm` up.
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
                    <span className="min-w-0 truncate sm:flex-1">
                      {insight.label}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums sm:shrink-0">
                      {renderSummary(insight)}
                    </span>
                  </span>
                ) : (
                  <span className="min-w-0 flex-1 truncate">
                    {insight.label}
                  </span>
                )}
                {renderSummary ? null : insight.tierScores &&
                  insight.tierScores.length > 0 ? (
                  <span className="flex shrink-0 gap-2 text-xs text-muted-foreground tabular-nums">
                    {insight.tierScores.map(({ tier, score }) => (
                      <span key={tier}>
                        {tierCode(tier)} {score.toFixed(2)}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {insight.score.toFixed(2)}
                  </span>
                )}
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <ul className="flex flex-col gap-2">
                {groupContributions(
                  insight.contributions,
                  resourceById,
                  shortLabel
                ).map((group) => (
                  <li
                    key={group.id}
                    className="flex flex-wrap items-center gap-2 text-xs"
                  >
                    {group.resource?.rarity ? (
                      <UpgradeIcon
                        id={group.id as unknown as UpgradeId}
                        rarity={group.resource.rarity}
                        crafted={group.resource.crafted ?? false}
                        className="shrink-0"
                      />
                    ) : null}
                    <span className="shrink-0 truncate">
                      {group.resource?.label ?? group.id}
                      <span className="text-muted-foreground">
                        {" "}
                        ×{group.count}
                      </span>
                    </span>
                    <LocationChips locations={group.locations} />
                  </li>
                ))}
              </ul>
              {renderFooter?.(insight)}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  )
}

function groupContributions<TId extends string>(
  contributions: CampaignInsightContribution<TId>[],
  resources: ReadonlyMap<TId, CampaignInsightResource>,
  shortLabel: ReturnType<typeof useCampaignDisplay>["shortLabel"]
) {
  const groups = new Map<
    TId,
    {
      id: TId
      resource?: CampaignInsightResource
      count: number
      value: number
      locations: { id: string; label: string; icon?: GameIcon }[]
    }
  >()
  for (const contribution of contributions) {
    const group = groups.get(contribution.upgradeId) ?? {
      id: contribution.upgradeId,
      resource: resources.get(contribution.upgradeId),
      count: contribution.count,
      value: 0,
      locations: [],
    }
    group.value += contribution.value
    if (
      group.locations.every(
        (location) => !(location.id === contribution.battleId)
      )
    ) {
      const descriptor = campaignDescriptor(
        contribution.campaignGroupId,
        contribution.type,
        contribution.challenge
      )
      const short = descriptor ? shortLabel(descriptor) : null
      group.locations.push({
        id: contribution.battleId,
        label: short
          ? `${short.name} ${short.code} ${contribution.nodeNumber}${short.challenge ? "B" : ""}`
          : contribution.campaignGroupId,
        icon: campaignIcon(
          contribution.campaignGroupId,
          contribution.type,
          contribution.challenge
        ),
      })
    }
    groups.set(contribution.upgradeId, group)
  }
  return [...groups.values()].toSorted((a, b) =>
    firstDifference(
      rarityRank(b.resource?.rarity ?? "Common") -
        rarityRank(a.resource?.rarity ?? "Common"),
      b.value - a.value
    )
  )
}
