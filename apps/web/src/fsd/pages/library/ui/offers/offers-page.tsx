import { useCallback, useId, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { X } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { useNumberFormat, useUrlQuery } from "@/shared/lib"
import { useTourPageSteps } from "@/shared/tour"
import {
  EmptyState,
  HowToRead,
  LocalReadFailure,
  PageToolbar,
  SearchField,
  ToolbarField,
  useViewPlacement,
} from "@/shared/ui"
import type { EventRewardFormat } from "@/widgets/event-rewards"

import {
  BLACKSTONE_PER_USD,
  CLEARED_LIBRARY_OFFER_FILTERS,
  LIBRARY_OFFERS_PAGE_SIZE,
  LIBRARY_OFFER_SORTS,
  filterLibraryOffers,
  libraryOffersQueryNarrows,
  readLibraryOffersQuery,
  writeLibraryOffersQuery,
} from "../../model/offers/library-offers"
import type {
  LibraryOffer,
  LibraryOffersQuery,
} from "../../model/offers/library-offers"
import { useLibraryOffers } from "../../model/offers/use-library-offers"
import { useLibraryOffersTutorial } from "./library-offers.tutorial"
import { OfferDetailsDialog } from "./offer-details-dialog"
import { OfferRow } from "./offer-row"

/** The search writes the URL, so it waits for a pause in typing. */
const SEARCH_DELAY_MS = 200

/** Category select value for every category (a Select item can't have an empty value). */
const ALL_CATEGORIES = "__all__"

/**
 * `/library/offers`: every paid offer of the game data with its rewards valued in Blackstone, the
 * dollars that is worth at the Blackstone pack's rate, and that worth over the price. Search,
 * Category and Sort live in the URL, as does the open offer (`?offer=`). Public: catalog data only.
 */
export function OffersPage() {
  const { t, i18n } = useTranslation("library")
  useTourPageSteps(useLibraryOffersTutorial())
  const { read, categories, categoryLabel, nameOf, searchText, format } =
    useLibraryOffers()
  const { query, update } = useUrlQuery(
    readLibraryOffersQuery,
    writeLibraryOffersQuery
  )
  const setSearch = useCallback((q: string) => update({ q }), [update])
  // Clear filters remounts the search field, so a draft still waiting on its debounce is dropped.
  const [searchKey, setSearchKey] = useState(0)
  /** The row that opened the details, to hand focus back to on close. */
  const opener = useRef<{ button: HTMLElement; id: string } | null>(null)
  const offers = read.status === "ready" ? read.data : undefined
  const listed = useMemo(
    () =>
      offers
        ? filterLibraryOffers(offers, query, searchText, i18n.language)
        : [],
    [offers, query, searchText, i18n.language]
  )
  const selected = query.offer
    ? offers?.find((offer) => offer.id === query.offer)
    : undefined
  const clear = () => {
    setSearchKey((key) => key + 1)
    update(CLEARED_LIBRARY_OFFER_FILTERS)
  }

  if (read.status === "error") return <LocalReadFailure retry={read.retry} />

  return (
    <div className="flex flex-col gap-4" data-testid="library-offers-page">
      <PageToolbar
        find={
          <div
            aria-label={t("offers.toolbar.label")}
            className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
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
            <CategorySelect
              categories={categories}
              labelOf={categoryLabel}
              onChange={(category) => update({ category })}
              value={query.category}
            />
            {libraryOffersQueryNarrows(query) ? (
              <Button onClick={clear} variant="ghost">
                <X aria-hidden />
                {t("offers.toolbar.clearFilters")}
              </Button>
            ) : null}
          </div>
        }
        testId="library-offers-toolbar"
        view={
          <SortSelect
            onChange={(sort) => update({ sort })}
            value={query.sort}
          />
        }
      />
      <HowToRead summary={t("offers.howToRead.summary")}>
        <p>{t("offers.howToRead.rate", { rate: BLACKSTONE_PER_USD })}</p>
        <p className="mt-2">{t("offers.howToRead.prices")}</p>
      </HowToRead>
      {read.status === "loading" ? (
        <Skeleton className="h-64 w-full" />
      ) : offers?.length === 0 ? (
        <EmptyState
          description={t("offers.empty.description")}
          testId="library-offers-empty"
          title={t("offers.empty.title")}
        />
      ) : listed.length === 0 ? (
        <EmptyState
          actions={
            <Button onClick={clear} variant="outline">
              {query.category === ""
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
          categoryLabel={categoryLabel}
          format={format}
          nameOf={nameOf}
          // A new search, category or sort starts again from the first page.
          key={`${query.q}\u0000${query.category}\u0000${query.sort}`}
          offers={listed}
          onOpen={(button, id) => {
            opener.current = { button, id }
            update({ offer: id })
          }}
        />
      )}
      <OfferDetailsDialog
        categoryLabel={categoryLabel}
        format={format}
        nameOf={nameOf}
        offer={selected}
        onCloseAutoFocus={(event) => {
          // Opened from state, not a Radix trigger: hand focus back to the row.
          const from = opener.current
          opener.current = null
          if (!from?.button.isConnected) return
          event.preventDefault()
          from.button.focus()
        }}
        onOpenChange={(open) => {
          if (open) return
          if (opener.current?.id !== query.offer) opener.current = null
          update({ offer: "" })
        }}
      />
    </div>
  )
}

/** The listed offers, a page at a time with "Show more". */
function OfferList({
  offers,
  format,
  nameOf,
  categoryLabel,
  onOpen,
}: {
  offers: LibraryOffer[]
  format: EventRewardFormat
  nameOf: (offer: LibraryOffer) => string
  categoryLabel: (category: string) => string
  onOpen: (button: HTMLElement, id: string) => void
}) {
  const { t } = useTranslation("library")
  const count = useNumberFormat()
  const [shown, setShown] = useState(LIBRARY_OFFERS_PAGE_SIZE)
  const visible = offers.slice(0, shown)
  const more = Math.min(
    LIBRARY_OFFERS_PAGE_SIZE,
    offers.length - visible.length
  )
  return (
    <div className="flex flex-col gap-3">
      <p
        className="text-xs text-muted-foreground"
        data-testid="library-offers-count"
      >
        {t("offers.shownOf", {
          count: offers.length,
          shown: count.format(visible.length),
          total: count.format(offers.length),
        })}
      </p>
      <ul className="flex flex-col gap-2" data-testid="library-offers-list">
        {visible.map((offer) => (
          <li key={offer.id}>
            <OfferRow
              category={categoryLabel(offer.category)}
              format={format}
              name={nameOf(offer)}
              offer={offer}
              onOpen={(button) => onOpen(button, offer.id)}
            />
          </li>
        ))}
      </ul>
      {more > 0 ? (
        <Button
          className="self-center"
          onClick={() => setShown((value) => value + LIBRARY_OFFERS_PAGE_SIZE)}
          variant="outline"
        >
          {t("offers.showMore", { count: more })}
        </Button>
      ) : null}
    </div>
  )
}

function CategorySelect({
  categories,
  labelOf,
  value,
  onChange,
}: {
  categories: readonly string[]
  labelOf: (category: string) => string
  value: string
  onChange: (category: string) => void
}) {
  const { t } = useTranslation("library")
  const labelId = useId()
  return (
    <ToolbarField
      label={t("offers.toolbar.category")}
      labelId={labelId}
      testId="library-offers-category"
    >
      <Select
        onValueChange={(next) => onChange(next === ALL_CATEGORIES ? "" : next)}
        value={value === "" ? ALL_CATEGORIES : value}
      >
        <SelectTrigger aria-labelledby={labelId} className="min-w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="start" position="popper">
          <SelectItem value={ALL_CATEGORIES}>
            {t("offers.toolbar.allCategories")}
          </SelectItem>
          {categories.map((category) => (
            <SelectItem key={category} value={category}>
              {labelOf(category)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </ToolbarField>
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
