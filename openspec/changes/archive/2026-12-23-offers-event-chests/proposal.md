## Why

On Library › Offers, an event's chests (HRE crates, Legendary Event and seasonal chests) were mixed with the offers sold for money and rated Great, Fair or Poor. A player earns their currency by playing, so a rating says nothing, and the chain could not be read in order. Their currency and some rewards also had no icon.

## What Changes

- An event's chests are a group of their own after its offers: the whole chain in order, each with its cost and the chain's cost up to it.
- They have no value for money and no verdict.
- HRE and Legendary Event currency have the icon of the event's faction.
- A dollar counts as 125 Blackstone, the rate of the $9.99 Blackstone pack, instead of 130.
- The game's icons for random XP books and other random rewards are added.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `library-offers`: event chests as a chain, event currency icons.
- `offers-for-you`: a chest's own value and days of energy are in its details, not its row.

## Impact

- `apps/web/src/fsd/pages/library/{model,ui}/offers`, `packages/game-catalog` currency icons (also used on the HRE pages), `datamine/sprites.txt`, the `library` and `eventShops` locale strings.
- No API change.
