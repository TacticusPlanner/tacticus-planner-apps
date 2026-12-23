## Why

On Dailies › HSE a farm list row shows only the total points it will earn (points per raid times raids), so a player can't tell how many points a raid or an energy is worth, the number that matters most for a Home Screen Event (REQ-297, #1081). Only the "Ignore goals" list shows it.

## What Changes

- Each farm list row also shows its points per raid and points per energy, as the "Ignore goals" list does. Rows still show no raid count or energy.
- On a phone both lists put these rates on a line of their own under the row, so the battle, goals, total and drop stay on their line.

## Capabilities

### Modified Capabilities

- `daily-raids-home-screen-event`: what a farm list row shows, and where the rates sit on a phone.

## Impact

- `apps/web`: `features/daily-raids` HSE lists share their point badges. No new strings, no API change.
