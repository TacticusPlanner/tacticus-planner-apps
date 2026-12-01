## Why

On an event page, players want to find one character by name to see which objectives it fits. Today the leaderboards can only be filtered by objective, which is the thing they are trying to find out, so they scroll the whole list (UserJot: [Add character name search to LRE pages](https://tacticusplanner.userjot.com/feedback/p/add-character-name-search-to-lre-pages), REQ-229, issue #874).

## What Changes

- The lane leaderboards and the Overview's cross-lane leaderboard get a **Search units** box first in their controls bar, before the Overview's lane picker and the Filters button.
- It matches like the Master table's search: the localized name, the unit's other names and the start of a faction word, ignoring case, accents and punctuation. It combines with the filters but isn't counted on the Filters button, and Clear filters leaves it.
- A search no unit matches shows "No unit matches “x”." with a Clear search action, ahead of the filters' empty bodies.
- The query is shared by the lane and Overview leaderboards and resets on leaving the page, like the filters.

## Capabilities

### Modified Capabilities

- `legendary-event-eligibility`: the leaderboards can be searched by unit name.

## Impact

- `apps/web`: `pages/legendary-events` (leaderboard view model, controls, empty body, page state) and `leaderboard.search`, `leaderboard.noneMatchSearch`, `leaderboard.clearSearch` copy in every locale. No API change.
