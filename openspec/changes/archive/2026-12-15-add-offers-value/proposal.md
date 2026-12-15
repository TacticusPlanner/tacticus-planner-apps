## Why

Players want to know whether a paid offer is worth its price. The API's new `offers` dataset prices every real-money offer of the datamine in Blackstone (BS). The research and decisions are in the "Blackstone value of paid offers" doc (https://claude.ai/artifact/LVrdNxkA8gPfTS73vB9iov): Blackstone converts to dollars at 130 BS per $ (the $19.99 pack), and an offer's multiple is its value over what its price buys as Blackstone. Severyn asked for every offer, unreleased ones included, on a new Library page.

Companion change: `add-offers-value` in `tacticus-planner-api` (the `offers` dataset). That half applies first. A follow-up change, `add-offers-for-you`, adds per-player pricing.

## What Changes

- The game catalog client syncs the optional `offers` dataset (schema, storage, query).
- New public page Library › Offers at `/library/offers`: every offer with its price, Blackstone value, dollar worth and multiple at list prices; search, category filter and sort; an offer's detail lists each reward with its quantity, Blackstone price and basis, and marks unpriced rewards.
- Nav entry, i18n strings and a page tour.

## Capabilities

### New Capabilities

- `library-offers`: the Library › Offers page.

### Modified Capabilities

None.

## Impact

- `packages/game-catalog`: `offers` dataset key, schema, mapper and query.
- `apps/web`: `pages/library` offers route, model and UI; `nav-items.ts`; `library` locale strings; `openapi` re-pin to the API PR.
