## Why

Severyn asked (Dec 16) for event names to carry the featured hero ("Hero Release Event 46 (Daras)", "Battle pass 43 (Ahriman)"), for a filter by unit (character or MoW) that keeps the offers paying its shards or unlocking it, and for filters by orbs, upgrades, items, ability badges and MoW components.

## What Changes

- Battle pass, Quest event, Hero Release Event and Legendary Event pass sections name their featured hero after the event: the HRE's own hero (by its event number), else the hero whose shards the event's offers pay most.
- A Unit filter (`?unit=`): a character or MoW picker, grouped by faction, listing only units some offer pays shards for or unlocks; it keeps the offers that pay that unit.
- A Reward filter (`?reward=`): orbs, upgrades, items (forge badges and item materials count as items), ability badges or MoW components; it keeps the offers paying that kind of reward.
- The tour's Find step mentions both filters.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `library-offers`: event names carry the featured hero; offers can be filtered by unit and by kind of reward.

## Impact

- `apps/web/src/fsd/pages/library/model/offers/offer-reward-kinds.ts` (new), `library-offers.ts`, `use-library-offers.ts`, `offer-events.ts`, `offer-event-dates.ts`; `ui/offers/offer-filters.tsx` (new) and `offers-page.tsx`; `library` locale strings in en/de/fr/es.
