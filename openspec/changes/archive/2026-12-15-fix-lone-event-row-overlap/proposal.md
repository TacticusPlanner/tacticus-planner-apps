# Proposal

Fixes tacticus-planner-apps#1109 (UserJot REQ-306).

## Why

On a phone, an HSE farm-list row that is alone in its campaign group ("Fall of Cadia Mirror Elite 39", often one of the rows "Show the next 5" adds) draws its full name under the goal portraits and points badge, so neither can be read. The name's box is sized as if it were 80px wide, so the badges stay on its line and the name overflows under them.

## What Changes

- A row's name is sized by its full text. When the name and the badges don't fit on one line, the badges wrap onto the next line, under the name, instead of covering it. Rows that fit (every desktop row, grouped "Battle 74" rows) stay on one line as before.
- The same row is used by the HRE lists, which get the same fix.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `daily-raids-home-screen-event`: adds "A lone HSE row's badges never cover its name".

## Impact

- `features/daily-raids/ui/home-screen-event/event-location-row.tsx`: the name wrapper is `flex-auto` instead of `flex-1`.
