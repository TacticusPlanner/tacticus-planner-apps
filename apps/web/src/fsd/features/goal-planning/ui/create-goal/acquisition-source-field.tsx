import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router"
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Label } from "@workspace/ui/components/label"
import { useIsMobile } from "@workspace/ui/hooks/use-mobile"
import { Pressable } from "@workspace/ui/components/pressable"
import type { ShopRewardOffer, ShopShardOffer } from "@workspace/game-catalog"
import type { BattleId, UpgradeId } from "@workspace/game-domain"

import { shopCurrencyIcon } from "@/entities/shops/reward"
import { EntityIcon, UpgradeIcon } from "@/shared/ui"
import { shopOfferPerDay } from "@/entities/goal-farming"
import type { Battle, FarmLocation } from "@/entities/goal-farming"
import { GoalShardLocationsField } from "./goal-shard-locations-field"
import { shardIcon } from "@workspace/game-catalog"
import { hasNode } from "@/shared/lib"

const SHARD_ICON = shardIcon("Regular")

/** The weekdays a shop offer's slot can resolve to another reward (probability below 1) — i.e. where it
 *  shares a rotating slot (spec: *rotating-slot offer row content*). Empty for a guaranteed offer. A
 *  Mythic-material offer can be guaranteed on one weekday and rotating on others. */
function rotatingDays(offer: ShopRewardOffer) {
  return offer.days.filter((day) => (offer.probabilityByDay[day] ?? 0) < 1)
}

const isShardOffer = (offer: ShopRewardOffer): offer is ShopShardOffer =>
  "isMythic" in offer

const ALL_WEEK = 7
/** Whether a weekday list covers every day of the week. */
const isEveryDay = (days: readonly string[]) => new Set(days).size >= ALL_WEEK

/**
 * The Unlock/Ascension acquisition-source picker (plan: Campaigns/Onslaught/Shops multi-select,
 * tacticus-planner-apps#103) — replaces the single-select shard-source dropdown. Each top-level
 * group is rendered only when it can contribute for this goal and unit (spec: *A source group is
 * shown only when it can contribute*); renders nothing at all when none can. Groups start expanded
 * at/above the 768px breakpoint and collapsed below it (D9) — the same options, sub-options, and
 * selection either way.
 */
export function AcquisitionSourceField({
  showCampaigns,
  campaignEnabled,
  onCampaignEnabledChange,
  regularShardLocations,
  mythicShardLocations,
  battlesById,
  selectedShardLocationIds,
  onToggleShardLocation,
  campaignShardsPerDay = 0,
  campaignMythicShardsPerDay = 0,
  showOnslaught,
  onslaughtEnabled,
  onOnslaughtEnabledChange,
  onslaughtShardsPerDay = 0,
  onslaughtCurrentIsMythic = false,
  onslaughtProgressSaved,
  onNavigateAway,
  shopOffers,
  shopsEnabled,
  onShopsEnabledChange,
  selectedShopOfferIds,
  onToggleShopOffer,
  shopShardsPerDaySelected = 0,
}: {
  showCampaigns: boolean
  campaignEnabled: boolean
  onCampaignEnabledChange: (enabled: boolean) => void
  regularShardLocations: readonly FarmLocation[]
  mythicShardLocations: readonly FarmLocation[]
  battlesById: ReadonlyMap<BattleId, Battle>
  selectedShardLocationIds: readonly string[]
  onToggleShardLocation: (battleId: string, checked: boolean) => void
  campaignShardsPerDay?: number
  campaignMythicShardsPerDay?: number
  showOnslaught: boolean
  onslaughtEnabled: boolean
  onOnslaughtEnabledChange: (enabled: boolean) => void
  onslaughtShardsPerDay?: number
  /** True when the character's current progression is already in the Mythic tier, so the Onslaught
   *  yield is mythic shards — labels the shards/day figure accordingly. */
  onslaughtCurrentIsMythic?: boolean
  onslaughtProgressSaved: boolean
  /** Called when the user follows the "Edit Onslaught progress" link, so the host can close the
   *  goal-creation sheet without discarding its form state. */
  onNavigateAway?: () => void
  shopOffers: readonly ShopShardOffer[] | undefined
  shopsEnabled: boolean
  onShopsEnabledChange: (enabled: boolean) => void
  selectedShopOfferIds: readonly string[]
  onToggleShopOffer: (offerId: string, checked: boolean) => void
  shopShardsPerDaySelected?: number
}) {
  const { t } = useTranslation()
  const isMobile = useIsMobile()
  const showShops = (shopOffers?.length ?? 0) > 0

  if (!showCampaigns && !showOnslaught && !showShops) return null

  const shardsPerDayNote = (shards: number, mythic: boolean) => (
    <span className="flex items-center gap-1.5">
      <EntityIcon size="icon" alt="" className="shrink-0" src={SHARD_ICON} />
      {t(
        mythic
          ? "goals.create.acquisitionSources.shardsPerDayMythic"
          : "goals.create.acquisitionSources.shardsPerDay",
        { shards: shards.toFixed(1) }
      )}
    </span>
  )

  const campaignNote =
    campaignShardsPerDay > 0 || campaignMythicShardsPerDay > 0 ? (
      <span
        className="flex flex-wrap gap-x-3 gap-y-0.5"
        data-testid="create-goal-acquisition-yield-campaigns"
      >
        {campaignShardsPerDay > 0
          ? shardsPerDayNote(campaignShardsPerDay, false)
          : null}
        {campaignMythicShardsPerDay > 0
          ? shardsPerDayNote(campaignMythicShardsPerDay, true)
          : null}
      </span>
    ) : undefined

  return (
    <div className="grid gap-2" data-testid="create-goal-acquisition-sources">
      <Label>{t("goals.create.acquisitionSources.label")}</Label>
      {showCampaigns ? (
        <SourceGroup
          note={
            campaignEnabled &&
            [...regularShardLocations, ...mythicShardLocations].every(
              (location) =>
                !selectedShardLocationIds.includes(location.battleId)
            ) ? (
              <p
                className="text-sm text-muted-foreground"
                data-testid="create-goal-acquisition-cheapest-node"
              >
                {t("goals.create.acquisitionSources.cheapestNode")}
              </p>
            ) : undefined
          }
          checked={campaignEnabled}
          defaultExpanded={!isMobile}
          headerNote={campaignNote}
          label={t("goals.create.acquisitionSources.campaignsGroup")}
          onCheckedChange={onCampaignEnabledChange}
          testId="campaigns"
        >
          <GoalShardLocationsField
            battlesById={battlesById}
            onToggle={onToggleShardLocation}
            selectedIds={selectedShardLocationIds}
            shardLocations={regularShardLocations}
            shardType="Regular"
          />
          <GoalShardLocationsField
            battlesById={battlesById}
            onToggle={onToggleShardLocation}
            selectedIds={selectedShardLocationIds}
            shardLocations={mythicShardLocations}
            shardType="Mythic"
          />
        </SourceGroup>
      ) : null}
      {showOnslaught ? (
        <SourceGroup
          checked={onslaughtEnabled}
          defaultExpanded={!isMobile}
          headerNote={
            <span
              className="flex items-center gap-1.5"
              data-testid="create-goal-acquisition-yield-onslaught"
            >
              {onslaughtProgressSaved && onslaughtShardsPerDay > 0
                ? shardsPerDayNote(
                    onslaughtShardsPerDay,
                    onslaughtCurrentIsMythic
                  )
                : t("goals.create.acquisitionSources.onslaughtNoProgress")}
            </span>
          }
          label={t("goals.create.acquisitionSources.onslaughtGroup")}
          onCheckedChange={onOnslaughtEnabledChange}
          testId="onslaught"
        >
          <div
            className="grid gap-1 text-sm text-muted-foreground"
            data-testid="create-goal-onslaught-panel"
          >
            <Link
              className="font-medium text-primary underline"
              onClick={() => onNavigateAway?.()}
              to="/my-game/onslaught"
            >
              {t("goals.create.acquisitionSources.editOnslaughtProgress")}
            </Link>
          </div>
        </SourceGroup>
      ) : null}
      {showShops ? (
        <SourceGroup
          checked={shopsEnabled}
          defaultExpanded={!isMobile}
          headerNote={
            shopShardsPerDaySelected > 0 ? (
              <span data-testid="create-goal-acquisition-yield-shops">
                {shardsPerDayNote(shopShardsPerDaySelected, false)}
              </span>
            ) : undefined
          }
          label={t("goals.create.acquisitionSources.shopsGroup")}
          onCheckedChange={onShopsEnabledChange}
          testId="shops"
        >
          <div className="grid gap-1.5 sm:grid-cols-2">
            {(shopOffers ?? []).map((offer) => (
              <ShopOfferRow
                checked={selectedShopOfferIds.includes(offer.offerId)}
                key={offer.offerId}
                offer={offer}
                onToggle={onToggleShopOffer}
              />
            ))}
          </div>
        </SourceGroup>
      ) : null}
    </div>
  )
}

function SourceGroup({
  label,
  checked,
  onCheckedChange,
  defaultExpanded,
  testId,
  headerNote,
  note,
  children,
}: {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  defaultExpanded: boolean
  testId: string
  /** A compact yield line shown under the header at every viewport, expanded or not — so the
   *  groups' "shards/day" figures stay comparable at a glance. */
  headerNote?: React.ReactNode
  /** Shown under the header whether or not the group is expanded (e.g. the cheapest-node note). */
  note?: React.ReactNode
  children: React.ReactNode
}) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(defaultExpanded)
  const Chevron = expanded ? ChevronUpIcon : ChevronDownIcon
  const checkboxId = useId()

  return (
    <div
      className="grid gap-1.5 rounded-2xl border p-3"
      data-testid={`create-goal-acquisition-group-${testId}`}
    >
      {/* The label row toggles the group; the chevron alone shows or hides its options. */}
      <div className="flex items-center gap-2 pointer-coarse:min-h-12">
        <Checkbox
          checked={checked}
          data-testid={`create-goal-acquisition-group-${testId}-toggle`}
          id={checkboxId}
          onCheckedChange={(value) => onCheckedChange(value === true)}
        />
        <Label className="flex-1 pointer-coarse:min-h-12" htmlFor={checkboxId}>
          {label}
        </Label>
        <Pressable
          aria-expanded={expanded}
          aria-label={t("goals.create.acquisitionSources.toggleGroup", {
            group: label,
          })}
          className="relative rounded-full p-1 text-muted-foreground after:absolute after:-inset-1"
          data-testid={`create-goal-acquisition-group-${testId}-header`}
          onClick={() => setExpanded((current) => !current)}
        >
          <Chevron className="size-icon-sm shrink-0" />
        </Pressable>
      </div>
      {hasNode(headerNote) ? (
        <div className="pl-6 text-xs text-muted-foreground">{headerNote}</div>
      ) : null}
      {hasNode(note) ? <div className="pl-6">{note}</div> : null}
      {expanded ? <div className="grid gap-2 pl-6">{children}</div> : null}
    </div>
  )
}

/** Exported for the Ascension card's own mythic-only shop-offer row when Unlock is also enabled —
 *  see `goal-type-cards.tsx`'s `sharedWithUnlock` handling. */
export function ShopOfferRow({
  offer,
  checked,
  onToggle,
}: {
  offer: ShopRewardOffer
  checked: boolean
  onToggle: (offerId: string, checked: boolean) => void
}) {
  const { t } = useTranslation(["common", "shops"])
  const rotating = rotatingDays(offer)
  const currencyIcon = shopCurrencyIcon(offer.cost.currency)
  const currencyLabel = t(`shops:currency.${offer.cost.currency}`, {
    defaultValue: offer.cost.currency,
  })
  const days = offer.days.join(", ")
  const chance = Math.round(
    Math.max(0, ...rotating.map((day) => offer.probabilityByDay[day] ?? 0)) *
      100
  )

  return (
    <Label
      className="flex items-start gap-2 rounded-xl border p-2 font-normal"
      data-testid={`create-goal-shop-offer-${offer.offerId}`}
    >
      <Checkbox
        checked={checked}
        data-testid={`create-goal-shop-offer-checkbox-${offer.offerId}`}
        onCheckedChange={(value) => onToggle(offer.offerId, value === true)}
      />
      <span className="grid gap-0.5">
        <span className="flex items-center gap-1.5">
          {isShardOffer(offer) ? (
            <EntityIcon
              size="icon"
              alt=""
              className="shrink-0"
              src={SHARD_ICON}
            />
          ) : (
            <UpgradeIcon
              size="icon"
              className="shrink-0"
              id={offer.rewardType as UpgradeId}
              rarity="Mythic"
            />
          )}
          {t(`shops:shopName.${offer.shopId}`, { defaultValue: offer.shopId })}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {currencyIcon ? (
            <EntityIcon
              size="icon"
              alt=""
              className="shrink-0"
              src={currencyIcon}
            />
          ) : null}
          {t("goals.create.acquisitionSources.shopOfferAvailable", {
            qty: offer.rewardQty,
            amount: offer.maxPerDay,
            cost: offer.cost.amount,
            currency: currencyLabel,
          })}
        </span>
        <span className="text-xs text-muted-foreground">
          {isEveryDay(offer.days)
            ? t("goals.create.acquisitionSources.shopOfferEveryDay")
            : t("goals.create.acquisitionSources.shopOfferDays", { days })}
        </span>
        <span
          className="text-xs text-muted-foreground"
          data-testid={`create-goal-shop-offer-yield-${offer.offerId}`}
        >
          {isShardOffer(offer)
            ? t(
                offer.isMythic
                  ? "goals.create.acquisitionSources.shardsPerDayMythic"
                  : "goals.create.acquisitionSources.shardsPerDay",
                { shards: shopOfferPerDay(offer).toFixed(1) }
              )
            : t("goals.create.mythicMaterials.perDay", {
                amount: shopOfferPerDay(offer).toFixed(2),
              })}
        </span>
        {rotating.length > 0 ? (
          <span
            className="text-xs text-muted-foreground"
            data-testid={`create-goal-shop-offer-possible-${offer.offerId}`}
          >
            {t("goals.create.acquisitionSources.shopOfferPossibleReward")}
            {" — "}
            {isEveryDay(rotating)
              ? t("goals.create.acquisitionSources.shopOfferChanceEveryDay", {
                  percent: chance,
                })
              : t("goals.create.acquisitionSources.shopOfferChance", {
                  percent: chance,
                  days: rotating.join(", "),
                })}
          </span>
        ) : null}
      </span>
    </Label>
  )
}
