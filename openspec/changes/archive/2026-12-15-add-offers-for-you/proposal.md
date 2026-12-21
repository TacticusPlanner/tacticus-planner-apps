## Why

List prices answer "what is this worth in the game's own shop prices". Severyn wants the value for the signed-in player too: shards only count when a goal needs them, a hero's shards cost what that player pays for them (cheap on an unlocked campaign node, list price otherwise), energy costs what the player's Daily energy setting says, and the value turns into days of the player's energy saved. Decisions are in the "Blackstone value of paid offers" doc (https://claude.ai/artifact/LVrdNxkA8gPfTS73vB9iov).

Depends on `add-offers-value` (the Library › Offers page).

## What Changes

- A "Prices: List / For you" switch on Library › Offers, shown to signed-in players (kept in the URL as `prices=forYou`; a signed-out visitor sees list prices):
  - Need factor from goals, for hero shards: shards the player's Active goals still need count at the player's shard price; shards past that count at the Rogue Trader surplus rate (8.75 BS). Other rewards keep their list price.
  - Per-hero shard price: the cheaper of the list price and the player's cheapest campaign node for that hero (energy per shard × BS per energy), using only the nodes the player can raid today (the same eligible set Goals and Today use). No daily-capacity cap: a node counts for every needed shard.
  - Energy price from the Daily energy planning setting: the last refill it buys, or the first refill when it buys none. The value also reads as days of the player's daily energy.
- Rows, sorting and the offer details use the player's values in For you; each reward line says why it got its price.

## Capabilities

### New Capabilities

- `offers-for-you`: per-player offer values.

### Modified Capabilities

None.

## Impact

- `apps/web`: offers model (personal pricing), shards needed per unit in the plan's item needs, goals and planning-setting reads, UI switch and strings in en/de/fr/es.
