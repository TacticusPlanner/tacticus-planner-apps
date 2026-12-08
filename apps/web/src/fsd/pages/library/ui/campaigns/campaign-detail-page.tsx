import { useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"

import { unitNeighbours } from "@/entities/unit"
import { useNumberFormat } from "@/shared/lib"
import { AllowedFactionsChip } from "@/shared/ui"
import { CampaignBattleDialog } from "@/widgets/battle-preview"
import { useEventRewardFormat } from "@/widgets/event-rewards"

import {
  CAMPAIGNS_PATH,
  campaignPath,
} from "../../model/campaigns/campaign-library"
import type { CampaignLibraryEntry } from "../../model/campaigns/campaign-library"
import { useCampaignLabels } from "../../model/campaigns/use-campaign-labels"
import { UnitNavBar } from "../unit/unit-nav-bar"
import { CampaignBattleRow } from "./campaign-battle-row"
import { CampaignIcon } from "./campaign-icon"

const BATTLE_PARAM = "battle"

/**
 * A campaign's page: the shared top bar (back to Campaigns, Previous / Next through the list's
 * order), the campaign's name, battle count and allowed factions, then its battles in order. The
 * open battle lives in the URL (`?battle=`), so a battle can be linked to.
 */
export function CampaignDetailPage({
  entries,
  entry,
}: {
  entries: readonly CampaignLibraryEntry[]
  entry: CampaignLibraryEntry
}) {
  const { t } = useTranslation("library")
  const isMobile = useIsMobile()
  const number = useNumberFormat()
  const labels = useCampaignLabels()
  const rewards = useEventRewardFormat()
  const name = labels.name(entry)

  const neighbours = unitNeighbours(
    entries.map((candidate) => candidate.slug),
    entry.slug
  )
  const navTarget = (slug: string | undefined) => {
    const target = entries.find((candidate) => candidate.slug === slug)
    return target
      ? {
          to: campaignPath(target.slug),
          name: labels.name(target),
          state: null,
        }
      : undefined
  }

  return (
    <div className="flex flex-col gap-6" data-testid="campaign-detail-page">
      <div className="-mx-4 md:-mx-6">
        <UnitNavBar
          back={{ to: CAMPAIGNS_PATH, label: t("collections.campaigns.label") }}
          breadcrumb={[
            t("characterUnit.breadcrumbLibrary"),
            t("collections.campaigns.label"),
            name,
          ]}
          isMobile={isMobile}
          next={navTarget(neighbours.nextId)}
          position={
            neighbours.index >= 0
              ? t("unit.nav.position", {
                  index: neighbours.index + 1,
                  total: neighbours.total,
                })
              : undefined
          }
          previous={navTarget(neighbours.previousId)}
        />
      </div>
      <div
        className="flex flex-wrap items-center gap-x-4 gap-y-2"
        data-testid="campaign-header"
      >
        <div className="flex min-w-0 items-center gap-3">
          {entry.icon !== undefined ? <CampaignIcon src={entry.icon} /> : null}
          <div className="flex min-w-0 flex-col">
            <h2 className="text-lg font-semibold">{name}</h2>
            <p className="text-sm text-muted-foreground">
              {t("campaigns.battleCount", {
                count: entry.battles.length,
                formatted: number.format(entry.battles.length),
              })}
            </p>
          </div>
        </div>
        <AllowedFactionsChip factions={entry.alliesFactions} />
      </div>
      <section
        aria-label={t("campaigns.battles")}
        className="flex flex-col gap-2"
        data-testid="campaign-battles"
      >
        <ul className="flex flex-col gap-2">
          {entry.battles.map((battle) => (
            <li key={battle.id}>
              <CampaignBattleRow
                battle={battle}
                rewards={rewards}
                slug={entry.slug}
              />
            </li>
          ))}
        </ul>
      </section>
      <CampaignBattleDialogHost entry={entry} />
    </div>
  )
}

/**
 * The campaign battle dialog for the battle in `?battle=`. Only this reads the search params, so
 * opening or closing a battle re-renders the dialog, not the page and its battle rows.
 */
function CampaignBattleDialogHost({ entry }: { entry: CampaignLibraryEntry }) {
  const labels = useCampaignLabels()
  const [search, setSearch] = useSearchParams()
  const openBattle = entry.battles.find(
    (battle) => battle.id === search.get(BATTLE_PARAM)
  )
  const closeBattle = () =>
    setSearch(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete(BATTLE_PARAM)
        return next
      },
      { replace: true, preventScrollReset: true }
    )
  return (
    <CampaignBattleDialog
      onClose={closeBattle}
      target={
        openBattle
          ? {
              battleId: openBattle.id,
              title: labels.battleTitle(entry, openBattle),
            }
          : null
      }
    />
  )
}
