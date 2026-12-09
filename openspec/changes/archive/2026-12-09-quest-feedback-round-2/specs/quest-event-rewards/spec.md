## ADDED Requirements

### Requirement: Rewards still to earn are grouped like the Goals page

The "Still to earn" strip SHALL show the medals left, the featured hero's shards left with the hero's shard icon, the crates left, and the unopened crates' contents as the Goals page's resource chips (the shared `ResourceChipList`): one chip per reward type, and a type that comes in two or more rarities (XP books, ability badges, ascension orbs) folded into one chip with the summed amount (a range when the crates give one) that opens each rarity in a popover. Ascension orbs SHALL draw the alliance emblem on the rarity orb, here and wherever the app shows an orb of a known alliance.

#### Scenario: Several XP book rarities

- **GIVEN** unopened crates holding Uncommon, Rare and Mythic XP books
- **WHEN** the player taps the XP books chip
- **THEN** a popover lists each rarity with its amount

### Requirement: The Quest Bundle has an offer card

When the catalog serves the quest's `bundle`, the page SHALL end with a Quest Bundle card, like Survival's offers: its US price, that it is bought once per quest, what the purchase pays at once (each reward with its icon and amount) and the featured hero's shards per medal with the total over 51 medals. The header's "Quest Bundle" label SHALL be a link that scrolls to it.

#### Scenario: Parasite bundle

- **GIVEN** the Parasite of Mortrex bundle at 1999 cents with 2 shards per medal
- **THEN** the card shows "$19.99" and "+102" shards over 51 medals
