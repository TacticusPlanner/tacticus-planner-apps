## Why

The December 2026 V2 survey asked for two more LRE readability fixes that #749 / PR #1004 left out (issue #1010, UserJot [Improve Mobile LRE Readability and Battle Visibility](https://tacticusplanner.userjot.com/feedback/p/improve-mobile-lre-readability-and-battle-visibility-2), REQ-176):

- "The V2 tokenomics is information overload... no real schedule to follow. It's hard to look ahead to see what the next tokens are going to be." The Next token card's Up next list showed four tokens with no team, as loose rows.
- "Add the ability to minimize all the characters listed in an LRE track." The Event board lists up to seven units per objective in every lane, with no way to fold them away to reach the teams.

## What Changes

- Up next on the Next token card becomes a table of the next five tokens (was four): #, Battle, Clears, Team (portraits and name), Points and Total on desktop; #, Battle (team and cells under it) and Points (total under it) on a phone.
- Each Event board lane gets Hide units / Show units under its unit table, and the board header gets Collapse unit lists / Expand unit lists. Collapsed lanes are remembered per browser; picking an objective in a collapsed lane expands it.

## Capabilities

### Modified Capabilities

- `legendary-event-token-plan`: Up next lists five tokens, as a table with each token's team.
- `legendary-events-hub`: Event board unit lists collapse, one lane or all at once.

## Impact

- `apps/web`: `features/legendary-event-tokens/ui` (new `UpNextTable`, `NextTokenCard`, `TokenRow` loses its Up next variant), `lib/token-plan-view.ts` (`UP_NEXT_COUNT` 5), `pages/legendary-events` Event board and a new `event-board-collapse.ts` model, a new `legendaryEvents.eventBoardCollapsedLanes` browser preference, en/de/es/fr strings. No API or data change.
