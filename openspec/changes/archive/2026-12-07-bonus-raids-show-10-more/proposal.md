## Why

V2 survey (row 48): on Dailies › Today, Bonus raids' "Show more" reveals 5 entries at a time, so a player who wants to see a longer list has to click several times, and the count resets on every visit. Players asked for bigger steps.

## What Changes

- "Show N more" in Bonus raids reveals up to 10 entries per activation instead of 5 (`BONUS_STEP`).
- The default stays at the top 3, and Show less, the Full schedule link and the reset on project or filter changes are unchanged.

## Capabilities

### Modified Capabilities

- `daily-raids-today`: Bonus Raids' Show more step is 10.

## Impact

`apps/web`: `pages/dailies/model/today/today-view-model.ts` and its test, and a doc comment in `today-bonus-card.tsx`. No API, copy or i18n change (the label already reads "Show {{count}} more").
