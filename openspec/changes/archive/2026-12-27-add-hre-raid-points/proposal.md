## Why

During a Hero Release Event a campaign raid pays event points by its energy, its difficulty (skulls), an earlier Lightning Victory and the enemy power. The game shows only a range per battle, so a player can't tell which raid pays most for their roster.

## What Changes

- Dailies > HRE lists the raids of a running event with the points one raid pays, its skulls and its points per energy: the raids for the player's goals, or every battle with "Ignore goals", sorted like the HSE list.
- The planner works the skulls out as the game does: the enemy power against the player's best team for the battle.

## Capabilities

### Modified Capabilities

- `hre-payoff`: the raid list with points per raid, and its place in the layout.

## Impact

- `packages/game-catalog`: the `hre` schema names the campaign scoring fields it already receives; a skull icon.
- `apps/web`: `features/daily-raids` event lists accept points per battle beside the HSE trackers. No API change.
