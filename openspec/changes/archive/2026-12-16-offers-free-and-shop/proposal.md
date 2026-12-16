## Why

Severyn asked (Dec 16) to include free and non-money offers on Library › Offers, the battle pass free track for comparison, and subscriptions valued over all their days. The API now serves shop products with a `cost`, each pass's free track and subscription deliveries with `days` (api#360).

## What Changes

- The offer schema reads `cost` (`type`, `amount`, `bs`) and a reward's `days`, both optional.
- Price: real money in dollars, "Free" for no cost, else the currency's icon and amount (with its Blackstone worth for a non-Blackstone currency). A shop product's value for money is its value over its cost in Blackstone; sorting by price compares that cost at 130 Blackstone per dollar.
- Grouping: Blackstone Week calendar (new kind), seasonal progress chests and loyalty currency packs under their season, Legendary Event chests under their Legendary Event (renamed from "Legendary Event pass"), HRE crates under their HRE.
- Names: game titles for 185 more shop products (the generator also follows `shop/offers.json` `productId`), Blackstone deals named like their real-money twin, the free track, progress chests and crates, shop crates by the game's tier names, gold and energy refill steps, Blackstone Week days.
- Details: a subscription's line reads "60 a day for 30 days"; the free track reads "Free track". Category labels for the new categories; page description and how-to copy updated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `library-offers`: lists free and non-money offers with their cost, Blackstone Week, chests by event, subscription days.

## Impact

- `packages/game-catalog/src/schemas/offers.ts`; offers model (`library-offers.ts`, `offer-events.ts`, `use-library-offers.ts`), `ui/offers/offer-price.tsx` (new), `offer-row.tsx`, `offer-details-dialog.tsx`, `offers-page.tsx`; `scripts/generate-game-names-i18n.mjs` + `offerTitles`; `library` locales.
