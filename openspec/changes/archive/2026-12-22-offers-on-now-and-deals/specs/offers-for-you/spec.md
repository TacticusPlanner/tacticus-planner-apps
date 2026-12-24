## MODIFIED Requirements

### Requirement: For you prices energy from the Daily energy setting

In For you prices, energy SHALL count at the price of the last refill the player's Daily energy setting buys.

#### Scenario: Energy at the refill price

- **GIVEN** a Daily energy setting whose last refill costs 0.5 BS per energy
- **WHEN** an offer pays 600 energy
- **THEN** For you prices it at 300 BS

### Requirement: For you needs a signed-in player

The Prices switch SHALL show only to a signed-in player, with For you chosen by default. A signed-out visitor SHALL see list prices, also from a link with For you prices.

#### Scenario: Signed-out visitor opens a For you link

- **WHEN** a signed-out visitor opens `/library/offers?prices=forYou`
- **THEN** the page shows list values and no Prices switch

#### Scenario: Default for a signed-in player

- **WHEN** a signed-in player opens `/library/offers`
- **THEN** the page shows For you prices, and each row says "for you"

## ADDED Requirements

### Requirement: For you counts everything the player's goals need

In For you prices, a reward the player's active goals need (upgrades, ascension orbs, ability and forge badges, XP books, besides shards) SHALL count at its list price up to the amount they still need, and at a quarter of its list price beyond it. The details SHALL say how many of the reward the goals need. A reward whose use the plan can't tell (Blackstone, gold, random pools, mythic shards) SHALL keep its list price. When the player has no active goals the page SHALL use list prices for everything but energy and owned heroes and say so, and when the goals can't be read it SHALL show list prices with a retry.

#### Scenario: Orbs partly needed

- **GIVEN** the player's goals need 3 Legendary Imperial orbs
- **WHEN** an offer pays 5 of them
- **THEN** For you prices 3 at the list price and 2 at a quarter of it, and the details say "Your goals need 3 of 5"

### Requirement: A hero the player has is worth nothing

In For you prices, the unlock of a hero the player already has SHALL count as 0 and be marked Owned.

#### Scenario: Unlock of an owned hero

- **WHEN** an offer unlocks a hero in the player's roster
- **THEN** its unlock counts 0 BS and says "Owned"
