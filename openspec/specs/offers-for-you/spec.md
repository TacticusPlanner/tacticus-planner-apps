# offers-for-you Specification

## Purpose

Library › Offers values each paid offer for the signed-in player too (For you prices): hero shards at what the player pays for them and only as far as their goals need them, energy at their Daily energy setting's refill price, and the value as days of their daily energy.

## Requirements

### Requirement: Signed-in players can see offer values for them

For a signed-in player, the Offers page SHALL offer a For you prices view. In it, a hero's shards SHALL count at the player's shard price up to what the player's goals still need, and at 8.75 BS each beyond it. The player's shard price SHALL be the cheaper of the list price and the player's cheapest campaign node for that hero that they can raid today.

#### Scenario: Shards a goal needs on an unlocked Elite node

- **GIVEN** a goal needs 100 shards of a hero whose Elite node the player has unlocked, and a Daily energy setting of 538 (0.5 BS per energy)
- **WHEN** an offer pays 50 of that hero's shards
- **THEN** For you prices them at about 4.6 BS each, not 35

#### Scenario: Shards no goal needs

- **GIVEN** the player's goals need 40 shards of a hero
- **WHEN** an offer pays 102 of that hero's shards
- **THEN** For you prices 40 at the player's shard price and 62 at 8.75 BS each

#### Scenario: A hero with no node the player can raid

- **GIVEN** a goal needs shards of a hero with no campaign node the player can raid today
- **WHEN** an offer pays that hero's shards
- **THEN** For you prices the needed shards at the list price

### Requirement: For you prices energy from the Daily energy setting

In For you prices, energy SHALL count at the price of the last refill the player's Daily energy setting buys.

#### Scenario: Energy at the refill price

- **GIVEN** a Daily energy setting whose last refill costs 0.5 BS per energy
- **WHEN** an offer pays 600 energy
- **THEN** For you prices it at 300 BS

### Requirement: For you values read as days of energy

In For you prices, each offer SHALL also show its value in days of the player's daily energy (value ÷ (daily energy × BS per energy)), and rows, sorting and the offer details SHALL use the player's values. An event's chest SHALL show both in its details only: a player opens a chain in its order, so its rows are not there to compare values.

#### Scenario: Days of energy

- **GIVEN** a Daily energy setting of 600 at 0.5 BS per energy
- **WHEN** an offer is worth 1,402.5 BS for the player
- **THEN** its row reads "4.7 days of energy"

### Requirement: For you needs a signed-in player

The Prices switch SHALL show only to a signed-in player, with For you chosen by default. A signed-out visitor SHALL see list prices, also from a link with For you prices.

#### Scenario: Signed-out visitor opens a For you link

- **WHEN** a signed-out visitor opens `/library/offers?prices=forYou`
- **THEN** the page shows list values and no Prices switch

#### Scenario: Default for a signed-in player

- **WHEN** a signed-in player opens `/library/offers`
- **THEN** the page shows For you prices, and each row says "for you"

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
