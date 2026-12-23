## Why

An event shop that runs over several weeks compares the whole shopping list with the whole event's income (REQ-343, apps#1157). Currency earned in week 2 can't be spent in week 1, so a list that fits the event can still go over in week 1, and the page doesn't say so.

## What Changes

- **The Budget block adds a table by week** for events of two or more weeks: each week's list, its estimated income, and what is left at its end, free and with the bonus shipment. What a week leaves, or overspends, carries into the next one.
- **The All view's week headings** show the week's list total, and how far over the free income it goes.
- **The phone bar and the tablet button** name the first current or later week that goes over ("≈ 50 over free income in week 1") when the list fits the event as a whole. A list over the whole event's income reads as before.
- One-week events don't change.

## Capabilities

### New Capabilities

### Modified Capabilities

- `event-shop-shopping-list`: the budget by week.
- `event-shop-planner`: the bar and button warn about an overspent week.

## Impact

- `apps/web/src/fsd/features/shops/event-planner`: `model/budget.ts`, `model/shopping-list.ts`.
- `apps/web/src/fsd/pages/dailies`: the shopping list, the totals bar and their models.
- Locales en/de/es/fr. No API change: `estimatedWeeklyIncome` is already served per week.
