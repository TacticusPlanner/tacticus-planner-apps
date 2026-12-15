## Why

List prices answer "what is this worth in the game's own shop prices". Severyn wants the value for the signed-in player too: shards only count when a goal needs them, a hero's shards cost what that player pays for them (cheap on an unlocked campaign node, list price otherwise), energy costs what the player's Daily energy setting says, and the value turns into days of the player's energy saved. Decisions are in the "Blackstone value of paid offers" doc (https://claude.ai/artifact/LVrdNxkA8gPfTS73vB9iov).

Depends on `add-offers-value` (the Library › Offers page).

## What Changes

- A "For you" view on Library › Offers for signed-in players:
  - Need factor from goals: rewards a goal needs count fully; a hero's shards past what goals need count at the Rogue Trader surplus rate (8.75 BS).
  - Per-hero shard price: an unlocked campaign node at energy per shard × BS per energy, up to what the node can give in the horizon; else the list price.
  - Energy price and "days saved" from the Daily energy planning setting.
- The offer detail shows list and For you values side by side.

## Capabilities

### New Capabilities

- `offers-for-you`: per-player offer values.

### Modified Capabilities

- `library-offers`: the For you toggle.

## Impact

- `apps/web`: offers model (personal pricing), goals and planning-setting reads, UI toggle and strings.
