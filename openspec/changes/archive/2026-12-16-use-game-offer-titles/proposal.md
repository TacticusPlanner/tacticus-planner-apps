## Why

Library › Offers names most offers from their ids ("Elder leg chaos loot shd"), which reads strangely. Severyn asked (Dec 16) whether the datamine's language files carry the game's own offer names. They do, through the shop's view configs rather than the product id, and he chose to build them client side, in the game-name generator, rather than in the API.

## What Changes

- `generate-game-names-i18n.mjs` writes a new `offerTitles` namespace in en/de/es/fr: real-money product id -> the title the game's shop shows. A product's offers (`shop/offers.json`) name its views (`shop/productViewConfigs.json`), whose layout (`shop/productViewLayoutConfigs.json`) gives a `HeaderTerm` language key, directly or through a view parameter; the title's slots are filled from the view's parameters (a hero's name) and its markup dropped. Home screen carousels and popups don't count, and titles with a slot only the running game fills (the live event's name) are left out.
- `datamine/files.txt` fetches the four shop config files.
- Library › Offers shows the game's title where there is one, followed by what tells offers sharing a title apart (calendar day, Power Level, Quest bundle event, campaign with rarity and size, the built name of another event offer). Campaign hero unlocks and offers without a game title keep the name built from the id.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `library-offers`: offers are named by the game's shop titles.
- `datamine-source`: a generated `offerTitles` namespace.

## Impact

- `apps/web/scripts/generate-game-names-i18n.mjs`, `apps/web/datamine/files.txt`, `apps/web/public/locales/*/offerTitles.json`.
- `apps/web/src/fsd/pages/library/model/offers/use-library-offers.ts`, `library` locale strings, `i18next.d.ts`.
- 2,893 of 3,181 offers on 1.45 get a game title.
