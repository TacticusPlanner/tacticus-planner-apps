## Why

V1's Product Calendar lists offers by the calendar that sells them (a month's season, Advent, Holidays, Blackstone Week, Crescendo), day by day. Severyn asked (Dec 16) for Library › Offers to group offers by event in the same way. The game data names no event for most offers, but their ids do.

## What Changes

- Library › Offers always shows offers grouped by event (Severyn: there are too many offers for a flat list). An event is read from the offer id, or from the API's event fields for HRE, Quest and battle pass offers: a seasonal event (a month's season, Holidays, Crescendo, with its daily calendar and its pass, bundles and webstore offers), the Advent calendar, a battle pass, a Quest event, a Hero Release Event, a Legendary Event pass, a home screen event and a campaign event. Offers no event sells are grouped by category.
- Groups sit under a heading per kind of event (seasonal events, battle passes, campaign events…). Within a kind, running and upcoming events come first, ended ones last, then newest first.
- Battle passes, Quests and HREs are dated from the events calendar by featured hero; a month's season, Holidays and Advent end by the date in their id. A section says "Ends Dec 20", "Starts Dec 27" or "Ended".
- A new Event filter (kind of event, or not tied to an event, `?event=`), and the search also matches event names.
- A section summarises its dates, number of offers, calendar days and best value for money (For you values when they are on). A calendar's offers are in day order; the sort orders offers within a section.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `library-offers`: offers are grouped by event, ordered by kind, dated, and filterable by kind of event.

## Impact

- `apps/web/src/fsd/pages/library/model/offers/offer-events.ts`, `offer-event-dates.ts` and `use-offer-event-dates.ts` (new), `library-offers.ts`, `use-library-offers.ts` and `ui/offers/offers-page.tsx`, plus the `library` locale strings and the tour.
- Blackstone Week calendar offers are bought with Blackstone rather than real money, so they are not in the offers dataset and get no group.
