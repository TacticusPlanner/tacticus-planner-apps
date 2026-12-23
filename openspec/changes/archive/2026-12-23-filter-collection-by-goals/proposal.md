## Why

A player asked on UserJot ([REQ-367](https://tacticusplanner.userjot.com/feedback/p/filter-collection-to-characters-that-have-goals), apps#1200) to see only the units they have goals for on My Game › Collection. Collection filters by unit, team and progress, but nothing there reads the player's goals.

## What Changes

- A **Goals** filter in the Filters panel's Unit section lists only the characters and Machines of War with an active or paused goal, or only those without one, owned or not. Severyn asked for both sides on Dec 23. It is a panel filter, not a quick filter, because quick filters replace each other and this one has to combine with them.
- It is held in the URL as `goals=with` or `goals=without`, counts once in the Filters badge and the Unit section, and Clear filters resets it.
- It is offered only once the signed-in player's goals are read. Signed out, or when they cannot be read, it neither shows nor narrows the list. A roster shared by link does not offer it, since the goals would be the visitor's.

## Capabilities

### Modified Capabilities

- `player-collection`: the Unit section and the standalone filters gain Goals; the URL carries it.
- `roster-share-link`: a shared roster hides the Goals filter too.

## Impact

- `apps/web`: `pages/my-game` Collection (query, URL, view, toolbar, new `use-collection-goals`), `features/unit-filters` (Filters panel), `shared/ui/filter-label-icon.tsx`, `common` locales (en/de/fr/es). No API change: it reads the goals list the Goals page already uses.
