import { useSearchParams } from "react-router"
import { useTranslation } from "react-i18next"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { energyIcon, rarityIcon } from "@workspace/game-catalog"

import { unitNeighbours } from "@/entities/unit"
import { useNumberFormat, usePageHead } from "@/shared/lib"
import { AllowedFactionsChip, EntityIcon } from "@/shared/ui"
import { CampaignBattleDialog } from "@/widgets/battle-preview"
import {
  useEventRewardFormat,
  WithEventRewardFormat,
} from "@/widgets/event-rewards"

import {
  battleSections,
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
  const { t } = useTranslation(["library", "progression"])
  const isMobile = useIsMobile()
  const number = useNumberFormat()
  const labels = useCampaignLabels()
  const rewards = useEventRewardFormat()
  const name = labels.name(entry)
  usePageHead({
    title: t("seo.campaignTitle", { name }),
  })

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
            <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
              <span>
                {t("campaigns.battleCount", {
                  count: entry.battles.length,
                  formatted: number.format(entry.battles.length),
                })}
              </span>
              {entry.energyCost === undefined ? null : (
                <span
                  className="inline-flex items-center gap-1"
                  data-testid="campaign-energy"
                >
                  <EntityIcon alt="" size="icon" src={energyIcon()} />
                  {t("campaigns.energyEach", {
                    count: entry.energyCost,
                    formatted: number.format(entry.energyCost),
                  })}
                </span>
              )}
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
        {battleSections(entry.battles).map((section) => (
          <div
            className="flex flex-col gap-2"
            data-rarity-cap={section.rarityCap}
            data-testid="campaign-battle-section"
            key={`${section.rarityCap}-${section.battles[0]?.id}`}
          >
            {section.rarityCap === undefined ? null : (
              <h3 className="mt-2 flex items-center gap-2 border-b pb-1 text-sm font-semibold">
                <EntityIcon
                  alt=""
                  size="icon-md"
                  src={rarityIcon(section.rarityCap)}
                />
                {t("campaigns.rarityCap", {
                  rarity: t(`progression:rarities.${section.rarityCap}`),
                })}
              </h3>
            )}
            <ul className="flex flex-col gap-2">
              {section.battles.map((battle) => (
                <li key={battle.id}>
                  <CampaignBattleRow
                    battle={battle}
                    campaignEnergy={entry.energyCost}
                    rewards={rewards}
                    slug={entry.slug}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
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
  const { t } = useTranslation("library")
  const openIndex = entry.battles.findIndex(
    (battle) => battle.id === search.get(BATTLE_PARAM)
  )
  const openBattle = entry.battles[openIndex]
  const showBattle = (battleId: string | undefined) =>
    setSearch(
      (current) => {
        const next = new URLSearchParams(current)
        if (battleId === undefined) next.delete(BATTLE_PARAM)
        else next.set(BATTLE_PARAM, battleId)
        return next
      },
      { replace: true, preventScrollReset: true }
    )
  const previous = entry.battles[openIndex - 1]
  const next = entry.battles[openIndex + 1]
  return (
    <CampaignBattleDialog
      navigation={
        openBattle
          ? {
              previousLabel: t("campaigns.previousBattle"),
              nextLabel: t("campaigns.nextBattle"),
              onPrevious: previous ? () => showBattle(previous.id) : undefined,
              onNext: next ? () => showBattle(next.id) : undefined,
              position: t("unit.nav.position", {
                index: openIndex + 1,
                total: entry.battles.length,
              }),
            }
          : undefined
      }
      onClose={() => showBattle(undefined)}
      RewardFormat={WithEventRewardFormat}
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
