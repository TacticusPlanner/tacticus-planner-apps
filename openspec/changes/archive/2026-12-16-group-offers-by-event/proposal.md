## Why

V1's Product Calendar lists offers by the calendar that sells them (a month's season, Advent, Holidays, Blackstone Week, Crescendo), day by day. Severyn asked (Dec 16) for Library › Offers to group offers by event in the same way. The game data names no event for most offers, but their ids do.

## What Changes

- Library › Offers gets a **Group by: None / Event** control in the toolbar's View slot, carried in the URL (`?group=event`).
- Grouped by event, the filtered and sorted offers are shown as closed sections, one per event. An event is read from the offer id, or from the API's event fields for HRE, Quest and battle pass offers. The events are: a seasonal event (a month's season, Holidays, Crescendo, with its daily calendar and its pass, bundles and webstore offers), the Advent calendar, a battle pass, a Quest event, a Hero Release Event, a Legendary Event pass, a home screen event and a campaign event. Offers that no event sells come last.
- A section is titled with the event's name and summarises the event's kind, its number of offers, its calendar days and its best value for money (For you values when they are on). Sections follow the sort, with the event that has the best offer first. A calendar's offers are in day order.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `library-offers`: offers can be grouped by event.

## Impact

- `apps/web/src/fsd/pages/library/model/offers/offer-events.ts` (new), `library-offers.ts`, `use-library-offers.ts` and `ui/offers/offers-page.tsx`, plus the `library` locale strings.
- Blackstone Week calendar offers are bought with Blackstone rather than real money, so they are not in the offers dataset and get no group.
