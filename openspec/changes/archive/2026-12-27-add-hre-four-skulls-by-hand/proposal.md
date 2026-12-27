## Why

A raid counts the skulls of a battle against the player's best team, so a strong roster raids at 1 or 2 skulls and earns up to
6 points less per battle. Played by hand, the skulls count against the team deployed, but players can't tell which weaker
team still wins.

## What Changes

- A "4 skulls by hand" list on a running Hero Release Event: the battles with a team weak enough for 4 skulls and a fair
  chance to win, with the team, its power and limit, the chance, and the points against a raid's.
- Other teams for each battle: three random ones at a time, with a reroll, locked characters and the team picker's filters.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `hre-payoff`: a running event lists battles to play by hand for 4 skulls.

## Impact

- `pages/dailies`: the team search, the list and its section; the search runs only once the section opens.
- `entities/legendary-event`: the chance of a single battle outside a lane (`battleWinChance`).
