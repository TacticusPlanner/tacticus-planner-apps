import { useMemo, useState } from "react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@workspace/ui/components/button"

import { formatShortDate, useNumberFormat } from "@/shared/lib"
import { CollapsibleSection, EntityIcon } from "@/shared/ui"

import { LIBRARY_OFFERS_PAGE_SIZE } from "../../model/offers/library-offers"
import type {
  LibraryOffer,
  LibraryOfferSort,
} from "../../model/offers/library-offers"
import { bestMultiple } from "../../model/offers/offer-deals"
import type { ForYouValues, OfferDeal } from "../../model/offers/offer-deals"
import type { OfferEventDates } from "../../model/offers/offer-event-dates"
import type { OfferEvent } from "../../model/offers/offer-events"
import {
  freeToday,
  groupOfferDeals,
  offerSections,
  offerStatuses,
  splitToday,
} from "../../model/offers/offer-groups"
import type {
  OfferGroup,
  OfferSection,
  OfferSectionKind,
} from "../../model/offers/offer-groups"
import type { OfferOpenState } from "../../model/offers/use-offer-open-state"
import type { OfferRewardFormat } from "../../model/offers/use-library-offers"
import { OfferRow } from "./offer-row"

/** Offers an event on now shows before "Show more": enough to see its best without the rest of the page. */
const ROWS_ON_NOW = 5

/** A search or filter leaving this many events or fewer opens them all. */
const OPEN_GROUPS = 3

/** What every row of the list needs. */
export type OfferRowsProps = {
  format: OfferRewardFormat
  nameOf: (offer: LibraryOffer) => string
  categoryLabel: (category: string) => string
  forYou: ForYouValues
  onOpen: (button: HTMLElement, deal: OfferDeal) => void
}

/**
 * The listed deals by the event that sells them, in sections: what is on now (today's free offers
 * first, each event open), what is coming up, then the offers no event sells, the events nobody has
 * dated and the past ones, closed until opened. A search or filter opens the sections it finds
 * something in.
 */
export function OfferList({
  deals,
  allDeals,
  narrowed,
  sort,
  dates,
  nowMs,
  openState,
  eventName,
  eventArt,
  ...rows
}: OfferRowsProps & {
  /** The listed deals, in the sort's order. */
  deals: OfferDeal[]
  /** Every deal, before the search and filters. */
  allDeals: OfferDeal[]
  /** Whether a search or a filter is set. */
  narrowed: boolean
  sort: LibraryOfferSort
  dates: OfferEventDates
  nowMs: number
  openState: OfferOpenState
  eventName: (event: OfferEvent) => string
  eventArt: (event: OfferEvent) => {
    src: string | undefined
    portrait: boolean
  }
}) {
  const { t, i18n } = useTranslation("library")
  const count = useNumberFormat()
  const { categoryLabel, forYou } = rows
  const language = i18n.language
  const statuses = useMemo(
    () => offerStatuses(allDeals, dates, nowMs),
    [allDeals, dates, nowMs]
  )
  const { groups, sections, free } = useMemo(() => {
    const grouped = groupOfferDeals(deals, statuses, nowMs)
    return {
      groups: grouped,
      free: freeToday(grouped),
      sections: offerSections(grouped, {
        nameOf: (group) =>
          group.event === null
            ? categoryLabel(group.category ?? "")
            : eventName(group.event),
        locale: language,
        sort,
        forYou,
      }),
    }
  }, [deals, statuses, nowMs, categoryLabel, eventName, language, sort, forYou])
  const freeIds = new Set(free.map((deal) => deal.id))
  const openAll = narrowed && groups.length <= OPEN_GROUPS
  return (
    <div className="flex flex-col gap-3">
      <p
        className="text-xs text-muted-foreground"
        data-testid="library-offers-count"
      >
        {t("offers.events.shown", {
          count: groups.length,
          shown: count.format(deals.length),
          total: count.format(allDeals.length),
        })}
      </p>
      <div className="flex flex-col gap-6" data-testid="library-offers-groups">
        {sections.map((section) => (
          <SectionBlock
            folds={!narrowed}
            key={section.kind}
            openState={openState}
            section={section}
          >
            {section.kind === "now" && free.length > 0 ? (
              <FreeToday {...rows} deals={free} />
            ) : null}
            {section.groups.map((group) => (
              <EventGroup
                {...rows}
                art={group.event === null ? undefined : eventArt(group.event)}
                defaultOpen={openAll || section.kind === "now"}
                group={group}
                key={group.key}
                nowMs={nowMs}
                name={
                  group.event === null
                    ? categoryLabel(group.category ?? "")
                    : eventName(group.event)
                }
                openState={openState}
                section={section.kind}
                shownElsewhere={freeIds}
              />
            ))}
          </SectionBlock>
        ))}
      </div>
    </div>
  )
}

/** The sections that start closed: what a player can't buy today, or can at any time. */
const FOLDED: ReadonlySet<OfferSectionKind> = new Set([
  "always",
  "undated",
  "past",
])

/** A section's heading and groups; one of the folded sections opens and closes. */
function SectionBlock({
  section,
  folds,
  openState,
  children,
}: {
  section: OfferSection
  folds: boolean
  openState: OfferOpenState
  children: ReactNode
}) {
  const { t } = useTranslation("library")
  const { kind, groups } = section
  const title = t(`offers.sections.${kind}`)
  const key = `section:${kind}`
  const headingId = `library-offers-section-${kind}`
  const body = <div className="flex flex-col gap-2">{children}</div>
  if (FOLDED.has(kind))
    return (
      <CollapsibleSection
        className="border-0 bg-transparent p-0"
        data-section={kind}
        headingId={headingId}
        onOpenChange={(open) => openState.setOpen(key, open)}
        open={openState.isOpen(key, !folds)}
        summary={t(
          kind === "always"
            ? "offers.sections.categories"
            : "offers.sections.groups",
          { count: groups.length }
        )}
        testId="library-offers-section"
        title={<span className="text-lg">{title}</span>}
      >
        {body}
      </CollapsibleSection>
    )
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2"
      data-section={kind}
      data-testid="library-offers-section"
    >
      <h2 className="text-lg font-semibold" id={headingId}>
        {title}
      </h2>
      {body}
    </section>
  )
}

/** Today's free offers, above the events that give them. */
function FreeToday({
  deals,
  ...rows
}: OfferRowsProps & { deals: OfferDeal[] }) {
  const { t } = useTranslation("library")
  return (
    <section
      aria-labelledby="library-offers-free-today"
      className="flex flex-col gap-3 rounded-xl border bg-card p-3"
      data-testid="library-offers-free-today"
    >
      <h3 className="text-base font-semibold" id="library-offers-free-today">
        {t("offers.freeToday.title")}
      </h3>
      <OfferRows {...rows} deals={deals} />
    </section>
  )
}

/** One event's (or category's) deals, a page at a time, today's first for a running calendar. */
function EventGroup({
  group,
  name,
  art,
  section,
  defaultOpen,
  openState,
  shownElsewhere,
  nowMs,
  ...rows
}: OfferRowsProps & {
  group: OfferGroup
  name: string
  nowMs: number
  art: { src: string | undefined; portrait: boolean } | undefined
  section: OfferSectionKind
  defaultOpen: boolean
  openState: OfferOpenState
  /** The deals already in Free today. */
  shownElsewhere: ReadonlySet<string>
}) {
  const { t } = useTranslation("library")
  const [shown, setShown] = useState(
    section === "now" ? ROWS_ON_NOW : LIBRARY_OFFERS_PAGE_SIZE
  )
  const [allDays, setAllDays] = useState(false)
  const { shown: today, otherDays } = splitToday(group)
  // Today's stay on top when the other days join them.
  const deals = (allDays ? [...today, ...otherDays] : today).filter(
    (deal) => !shownElsewhere.has(deal.id)
  )
  const visible = deals.slice(0, shown)
  const more = Math.min(LIBRARY_OFFERS_PAGE_SIZE, deals.length - visible.length)
  if (deals.length === 0 && otherDays.length === 0) return null
  return (
    <CollapsibleSection
      data-ended={section === "past" || undefined}
      headingLevel="h3"
      icon={art === undefined ? undefined : <GroupArt {...art} />}
      onOpenChange={(open) => openState.setOpen(group.key, open)}
      open={openState.isOpen(group.key, defaultOpen)}
      summary={
        <GroupSummary forYou={rows.forYou} group={group} nowMs={nowMs} />
      }
      testId="library-offers-group-section"
      title={name}
    >
      <div className="flex flex-col gap-2">
        {visible.length === 0 ? null : <OfferRows {...rows} deals={visible} />}
        {more > 0 ? (
          <Button
            className="self-center"
            onClick={() =>
              setShown((value) => value + LIBRARY_OFFERS_PAGE_SIZE)
            }
            variant="outline"
          >
            {t("offers.showMore", { count: more })}
          </Button>
        ) : otherDays.length > 0 && !allDays ? (
          <Button
            className="self-center"
            onClick={() => {
              setAllDays(true)
              setShown((value) => value + otherDays.length)
            }}
            variant="outline"
          >
            {t("offers.days.showOther", { count: otherDays.length })}
          </Button>
        ) : null}
      </div>
    </CollapsibleSection>
  )
}

/** The event's hero portrait or icon, in one box so the titles line up. */
const GroupArt = ({
  src,
  portrait,
}: {
  src: string | undefined
  portrait: boolean
}) => (
  <span className="flex size-portrait-sm shrink-0 items-center justify-center">
    <EntityIcon alt="" size={portrait ? "portrait-sm" : "icon-lg"} src={src} />
  </span>
)

function OfferRows({
  deals,
  format,
  nameOf,
  categoryLabel,
  forYou,
  onOpen,
}: OfferRowsProps & { deals: readonly OfferDeal[] }) {
  return (
    <ul className="flex flex-col gap-2" data-testid="library-offers-list">
      {deals.map((deal) => (
        <li key={deal.id}>
          <OfferRow
            category={categoryLabel(deal.offer.category)}
            deal={deal}
            forYou={forYou}
            format={format}
            name={nameOf(deal.offer)}
            onOpen={(button) => onOpen(button, deal)}
          />
        </li>
      ))}
    </ul>
  )
}

/** A group's dates, the day it is on, how many offers it has and its best value for money. */
function GroupSummary({
  group,
  forYou,
  nowMs,
}: {
  group: OfferGroup
  forYou: ForYouValues
  nowMs: number
}) {
  const { t, i18n } = useTranslation("library")
  const ratio = useNumberFormat({
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const { status, today, deals } = group
  const best = bestMultiple(deals, forYou)
  return [
    status === null
      ? null
      : status.dated
        ? t(`offers.events.status.${status.phase}`, {
            date: formatShortDate(
              status.phase === "upcoming" ? status.startMs : status.endMs,
              i18n.language,
              nowMs
            ),
          })
        : t("offers.events.status.endedUndated"),
    today === null ? null : t("offers.events.day", today),
    t("offers.events.offers", { count: deals.length }),
    best === null
      ? null
      : t("offers.events.best", { multiple: ratio.format(best) }),
  ]
    .filter((part) => part !== null)
    .join(" · ")
}
