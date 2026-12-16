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

In For you prices, energy SHALL count at the price of the last refill the player's Daily energy setting buys, and other rewards SHALL keep their list price.

#### Scenario: Energy at the refill price

- **GIVEN** a Daily energy setting whose last refill costs 0.5 BS per energy
- **WHEN** an offer pays 600 energy
- **THEN** For you prices it at 300 BS

### Requirement: For you values read as days of energy

In For you prices, each offer SHALL also show its value in days of the player's daily energy (value ÷ (daily energy × BS per energy)), and rows, sorting and the offer details SHALL use the player's values.

#### Scenario: Days of energy

- **GIVEN** a Daily energy setting of 600 at 0.5 BS per energy
- **WHEN** an offer is worth 1,402.5 BS for the player
- **THEN** its row reads "4.7 days of energy"

### Requirement: For you needs a signed-in player

The Prices switch SHALL show only to a signed-in player. A link with For you prices SHALL show list prices to a signed-out visitor.

#### Scenario: Signed-out visitor opens a For you link

- **WHEN** a signed-out visitor opens `/library/offers?prices=forYou`
- **THEN** the page shows list values and no Prices switch
