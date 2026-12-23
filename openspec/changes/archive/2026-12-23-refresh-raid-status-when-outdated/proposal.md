## Why

The API is about to answer "never observed" (409) for a saved Guild Raid status that a game update made unusable (tacticus-planner-api#373), so the page asks for a refresh. The page decides on its automatic refresh once per visit, from the first status it has. If that is a cached status under an hour old it decides no refresh is due, the 409 then replaces it, and the page stays on "Syncing your guild's Guild Raid status" with no refresh running and no button to start one.

## What Changes

- A status that becomes "never observed" while the page is open starts one automatic refresh. A failed one is not repeated on that visit.

## Capabilities

### Modified Capabilities

- `dailies-guild-raid-status`: automatic refresh also covers a status that goes missing after the first check.

## Impact

- `useGuildRaidStatus` in `entities/guild-raid-status`.
- `PerformanceToolbar` in `pages/guild-performance`: reads the figures again after such a refresh too. No API or UI change.
