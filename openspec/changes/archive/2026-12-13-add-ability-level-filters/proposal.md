## Why

A player asked on UserJot ([REQ-296](https://tacticusplanner.userjot.com/feedback/p/add-ability-level-range-filters), tracked in apps#1066) for From / To ability level filters on My Game › Collection, for example to list every character whose first ability is level 1 to 35. Collection has Rank and Stars ranges but no way to narrow by ability level; the Abilities sort and the "Abilities behind level" quick filter only rank or flag units. Severyn decided on Dec 12 2026 that the filters cover characters and Machines of War.

## What Changes

- Two new roster filters in the Filters panel's Progression section: a range for the first ability (active / primary) and one for the second (passive / secondary), each 1 to 60 with either end optional. Only owned units match while one is set; a range set backwards is swapped.
- The labels name both unit kinds, or one while the Unit type filter (or the list) is of one kind.
- URL parameters `ability1Min`, `ability1Max`, `ability2Min`, `ability2Max`; an out-of-range value is dropped and a backwards range swapped in the URL, like the other ranges.
- Like Rank and Stars, they are disabled and explained without a synced roster, and the Library (catalog scope) does not offer them.
- Each range counts once in the Filters badge and the Progression section count; Clear filters clears them.

## Capabilities

### Modified Capabilities

- `player-collection`: the Progression section lists the ability level ranges; the standalone filters gain them; they join the roster-dependent controls.

## Impact

- `apps/web`: `features/unit-filters` (model, URL params, matcher, Filters panel), `pages/my-game/model/collection-view.ts`, `shared/ui/filter-label-icon.tsx` (ability badge icon), `common` locales (en/de/fr/es). No API change.
