import { useCallback, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useIsAuthenticated } from "@azure/msal-react"
import { X } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import { useAnalyticsActions } from "@/shared/analytics"
import { useNumberFormat, useUrlQuery } from "@/shared/lib"
import { useTourPageSteps } from "@/shared/tour"
import {
  EmptyState,
  FiltersControl,
  HowToRead,
  LocalReadFailure,
  PageToolbar,
  SearchField,
  SegmentedControl,
  useViewPlacement,
} from "@/shared/ui"

import {
  BLACKSTONE_PER_USD,
  CLEARED_LIBRARY_OFFER_FILTERS,
  LIBRARY_OFFER_PRICES,
  LIBRARY_OFFER_SORTS,
  activeOfferFilters,
  libraryOffersQueryNarrows,
  readLibraryOffersQuery,
  shownPrices,
  writeLibraryOffersQuery,
} from "../../model/offers/library-offers"
import type { LibraryOffersQuery } from "../../model/offers/library-offers"
import {
  GREAT_MULTIPLE,
  dealValue,
  filterOfferDeals,
  sortOfferDeals,
} from "../../model/offers/offer-deals"
import type { ForYouValues, OfferDeal } from "../../model/offers/offer-deals"
import { offerEvent } from "../../model/offers/offer-events"
import { SURPLUS_SHARD_BS, forYouOffer } from "../../model/offers/offer-for-you"
import { useLibraryOffers } from "../../model/offers/use-library-offers"
import { useOfferEventDates } from "../../model/offers/use-offer-event-dates"
import { useOfferOpenState } from "../../model/offers/use-offer-open-state"
import type { OfferOpenState } from "../../model/offers/use-offer-open-state"
import { useOffersForYou } from "../../model/offers/use-offers-for-you"
import { useLibraryOffersTutorial } from "./library-offers.tutorial"
import { OfferDetailsDialog } from "./offer-details-dialog"
import { OfferFilterFields } from "./offer-filters"
import { OfferList } from "./offer-list"
import { OffersSkeleton } from "./offers-skeleton"

/** The search writes the URL, so it waits for a pause in typing. */
const SEARCH_DELAY_MS = 200

/** The filters whose use is counted; the search is not one of them. */
const COUNTED_FILTERS = ["event", "category", "reward", "unit"] as const

/** Everything but the search. */
const CLEARED_FILTERS: Partial<LibraryOffersQuery> = {
  category: "",
  event: "",
  unit: "",
  reward: "",
}

/**
 * `/library/offers`: which offers of the game are worth buying now. Every offer with what it is
 * worth over its price, those on now first. A signed-in player sees that worth for their own goals
 * (For you prices) unless they switch to list prices, which are catalog data only. Search, filters,
 * Sort and Prices live in the URL, as does the open offer (`?offer=`).
 */
export function OffersPage() {
  const { t } = useTranslation("library")
  useTourPageSteps(useLibraryOffersTutorial())
  const isAuthenticated = useIsAuthenticated()
  const { captureEvent } = useAnalyticsActions()
  const decimal = useNumberFormat({ maximumFractionDigits: 2 })
  const data = useLibraryOffers()
  const { query, update } = useUrlQuery(
    readLibraryOffersQuery,
    writeLibraryOffersQuery
  )
  const setSearch = useCallback((q: string) => update({ q }), [update])
  // Clear filters remounts the search field, so a draft still waiting on its debounce is dropped.
  const [searchKey, setSearchKey] = useState(0)
  const clear = () => {
    setSearchKey((key) => key + 1)
    update(CLEARED_LIBRARY_OFFER_FILTERS)
  }
  const setFilter = (patch: Partial<LibraryOffersQuery>) => {
    for (const filter of COUNTED_FILTERS)
      if (patch[filter])
        captureEvent({ type: "library_offers_filter_set", filter })
    update(patch)
  }
  // Kept here, above the prices: switching them mounts the list anew.
  const openState = useOfferOpenState(
    [
      query.q.trim(),
      query.event,
      query.category,
      query.reward,
      query.unit,
    ].join("\u0000")
  )
  const prices = shownPrices(query, isAuthenticated)

  if (data.read.status === "error")
    return <LocalReadFailure retry={data.read.retry} />

  const results = { clear, data, openState, query, update }

  return (
    <div className="flex flex-col gap-4" data-testid="library-offers-page">
      <PageToolbar
        compactView
        find={
          <div
            aria-label={t("offers.toolbar.label")}
            className="flex min-w-0 flex-1 items-center gap-2"
            data-testid="library-offers-find"
            role="search"
          >
            <SearchField
              debounceMs={SEARCH_DELAY_MS}
              key={searchKey}
              label={t("offers.toolbar.search")}
              onChange={setSearch}
              placeholder={t("offers.toolbar.search")}
              testId="library-offers-search"
              value={query.q}
            />
            <FiltersControl
              count={activeOfferFilters(query)}
              onClear={() => update(CLEARED_FILTERS)}
              size="compact"
              testId="library-offers-filters"
            >
              <OfferFilterFields
                categories={data.categories}
                categoryLabel={data.categoryLabel}
                query={query}
                unitGroups={data.unitGroups}
                unitIcon={data.unitIcon}
                update={setFilter}
              />
            </FiltersControl>
            {libraryOffersQueryNarrows(query) ? (
              <Button className="max-md:hidden" onClick={clear} variant="ghost">
                <X aria-hidden />
                {t("offers.toolbar.clearFilters")}
              </Button>
            ) : null}
          </div>
        }
        testId="library-offers-toolbar"
        view={
          <>
            {isAuthenticated ? (
              <SegmentedControl
                label={t("offers.toolbar.prices")}
                onValueChange={(next) => {
                  captureEvent({
                    type: "library_offers_prices_changed",
                    prices: next,
                  })
                  // For you is what a signed-in player gets with nothing in the URL.
                  update({ prices: next === "forYou" ? "" : next })
                }}
                options={LIBRARY_OFFER_PRICES.map((mode) => ({
                  value: mode,
                  label: t(`offers.toolbar.priceModes.${mode}`),
                }))}
                testId="library-offers-prices"
                value={prices}
              />
            ) : null}
            <SortSelect
              onChange={(sort) => update({ sort })}
              value={query.sort}
            />
          </>
        }
      />
      <HowToRead summary={t("offers.howToRead.summary")}>
        <p>{t("offers.howToRead.rate", { rate: BLACKSTONE_PER_USD })}</p>
        <p className="mt-2">
          {t("offers.howToRead.verdicts", { great: GREAT_MULTIPLE })}
        </p>
        <p className="mt-2">{t("offers.howToRead.sizes")}</p>
        <p className="mt-2">{t("offers.howToRead.prices")}</p>
        {isAuthenticated ? (
          <p className="mt-2">
            {t("offers.howToRead.forYou", {
              surplus: decimal.format(SURPLUS_SHARD_BS),
            })}
          </p>
        ) : null}
      </HowToRead>
      {data.read.status === "loading" ? (
        <OffersSkeleton />
      ) : prices === "forYou" ? (
        <ForYouResults {...results} />
      ) : (
        <OfferResults {...results} />
      )}
    </div>
  )
}

type ResultsProps = {
  data: ReturnType<typeof useLibraryOffers>
  query: LibraryOffersQuery
  update: (patch: Partial<LibraryOffersQuery>) => void
  clear: () => void
  openState: OfferOpenState
  /** The player's own values by offer id (For you prices); list prices without. */
  forYou?: ForYouValues
}

/**
 * The offers valued for the signed-in player, once their plan has loaded; at list prices, saying so,
 * when it can't be read.
 */
function ForYouResults(props: Omit<ResultsProps, "forYou">) {
  const { t } = useTranslation("library")
  const state = useOffersForYou()
  const context = state.status === "ready" ? state.context : undefined
  const { deals } = props.data
  const forYou = useMemo(
    () =>
      context
        ? new Map(
            deals.flatMap((deal) =>
              deal.sizes.map((offer) => [offer.id, forYouOffer(offer, context)])
            )
          )
        : undefined,
    [deals, context]
  )
  if (state.status === "error")
    return (
      <>
        <LocalReadFailure
          message={t("offers.forYou.failed")}
          retry={state.retry}
        />
        <OfferResults {...props} />
      </>
    )
  if (!forYou) return <OffersSkeleton />
  return (
    <>
      {context?.needs.size === 0 ? (
        <p
          className="text-sm text-muted-foreground"
          data-testid="library-offers-no-needs"
        >
          {t("offers.forYou.noNeeds")}
        </p>
      ) : null}
      <OfferResults {...props} forYou={forYou} />
    </>
  )
}

/** The listed offers (or why there are none) and the open offer's details. */
function OfferResults({
  data,
  query,
  update,
  clear,
  openState,
  forYou,
}: ResultsProps) {
  const { t, i18n } = useTranslation("library")
  const { captureEvent } = useAnalyticsActions()
  const { deals, searchText } = data
  const { dates, nowMs, ready } = useOfferEventDates()
  /** The row that opened the details, to hand focus back to on close. */
  const opener = useRef<{ button: HTMLElement; id: string } | null>(null)
  const { q, category, event, unit, reward, sort } = query
  const listed = useMemo(
    () =>
      sortOfferDeals(
        filterOfferDeals(
          deals,
          { q, category, event, unit, reward },
          searchText,
          i18n.language
        ),
        sort,
        forYou
      ),
    [
      deals,
      q,
      category,
      event,
      unit,
      reward,
      sort,
      searchText,
      i18n.language,
      forYou,
    ]
  )
  const selected =
    query.offer === ""
      ? undefined
      : deals.find((deal) => deal.sizes.some((size) => size.id === query.offer))
  const open = (button: HTMLElement, deal: OfferDeal) => {
    opener.current = { button, id: deal.id }
    const value = dealValue(deal, forYou)
    captureEvent({
      type: "library_offer_details_opened",
      prices: forYou ? "forYou" : "list",
      eventKind: offerEvent(deal.offer)?.kind ?? "none",
      verdict: value.state === "valued" ? value.verdict : null,
    })
    update({ offer: deal.offer.id })
  }
  return (
    <>
      {!ready ? (
        <OffersSkeleton />
      ) : deals.length === 0 ? (
        <EmptyState
          description={t("offers.empty.description")}
          testId="library-offers-empty"
          title={t("offers.empty.title")}
        />
      ) : listed.length === 0 ? (
        <EmptyState
          actions={
            <Button onClick={clear} variant="outline">
              {activeOfferFilters(query) === 0
                ? t("offers.noMatch.clearSearch")
                : t("offers.toolbar.clearFilters")}
            </Button>
          }
          description={t("offers.noMatch.description")}
          testId="library-offers-no-match"
          title={t("offers.noMatch.title")}
          variant="no-match"
        />
      ) : (
        <OfferList
          allDeals={deals}
          categoryLabel={data.categoryLabel}
          chestArt={data.chestArt}
          dates={dates}
          deals={listed}
          eventArt={data.eventArt}
          eventName={data.eventName}
          forYou={forYou}
          formatOf={data.formatOf}
          nameOf={data.nameOf}
          narrowed={libraryOffersQueryNarrows(query)}
          nowMs={nowMs}
          onOpen={open}
          openState={openState}
          sort={sort}
        />
      )}
      <OfferDetailsDialog
        data={data}
        deal={selected}
        forYou={forYou}
        onCloseAutoFocus={(closing) => {
          // Opened from state, not a Radix trigger: hand focus back to the row.
          const from = opener.current
          opener.current = null
          if (!from?.button.isConnected) return
          closing.preventDefault()
          from.button.focus()
        }}
        onOpenChange={(next) => {
          if (next) return
          if (opener.current?.id !== selected?.id) opener.current = null
          update({ offer: "" })
        }}
        onSizeChange={(offer) => update({ offer })}
        sizeId={query.offer}
      />
    </>
  )
}

function SortSelect({
  value,
  onChange,
}: {
  value: LibraryOffersQuery["sort"]
  onChange: (sort: LibraryOffersQuery["sort"]) => void
}) {
  const { t } = useTranslation("library")
  const inSheet = useViewPlacement() === "sheet"
  return (
    <Select
      onValueChange={(next) => {
        const sort = LIBRARY_OFFER_SORTS.find((option) => option === next)
        if (sort) onChange(sort)
      }}
      value={value}
    >
      {/* A combobox is not named by its content, so the label carries the current sort too. */}
      <SelectTrigger
        aria-label={`${t("offers.toolbar.sort")}: ${t(`offers.toolbar.sorts.${value}`)}`}
        className={inSheet ? "w-full" : "w-56"}
        data-testid="library-offers-sort"
      >
        <span className="text-muted-foreground">
          {t("offers.toolbar.sort")}:
        </span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end" position="popper">
        {LIBRARY_OFFER_SORTS.map((sort) => (
          <SelectItem key={sort} value={sort}>
            {t(`offers.toolbar.sorts.${sort}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
