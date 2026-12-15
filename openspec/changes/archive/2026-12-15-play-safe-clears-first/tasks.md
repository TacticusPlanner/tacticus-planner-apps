## 1. Order

- [x] 1.1 Add `safeFirstOrder` (tiers, opener and same-battle constraints, running points) with unit tests.
- [x] 1.2 Apply it per run section in `buildTokenPlanView` (not in the 1-click plan), re-forecast, and give the Next token the `safeFirst` reason when it changes the shown token.

## 2. Up next

- [x] 2.1 Tag Up next rows past the safe depth "Likely clear" and split rows at the tier boundary.
- [x] 2.2 Add the `safeFirst` reason in en/de/es/fr and update the view, card and plan list tests.
