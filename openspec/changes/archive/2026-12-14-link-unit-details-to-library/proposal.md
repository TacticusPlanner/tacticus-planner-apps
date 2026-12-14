# Proposal

Fixes tacticus-planner-apps#1097 (UserJot REQ-301).

## Why

On LRE › Current run, the popup on a team portrait shows a character's name, rarity, rank and ability levels, but there is no way to go from it to the character. Players want to check things like how much damage the active ability does at their level, which the Library character page already shows.

## What Changes

- The unit chip's details panel (click, Enter or long-press) ends with an **Open in Library** link to the unit's Library character page. Every LRE surface that uses the shared chip gets it: Current run's Next token card, Teams cards, token popovers, the team picker and suggestions, and the plan wizard's teams step.
- The hover tooltip stays non-interactive and has no link. A tap still opens the panel, never navigates, so a stray tap can't leave the page.
- Same tab: the browser's Back returns to the event page.
- Strings in en, de, es and fr.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `legendary-events-hub`: "A unit chip offers the unit's details" adds the Library link to the details panel.

## Impact

- `entities/legendary-event`: `event-unit-chip-details.tsx` (new `EventUnitChipLibraryLink`, `footer` slot), `event-unit-chip.tsx` (panel passes the link).
- `entities/unit/@x/legendary-event.ts` exposes `unitLibraryPath`.
