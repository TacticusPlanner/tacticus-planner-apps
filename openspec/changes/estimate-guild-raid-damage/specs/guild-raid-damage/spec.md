## ADDED Requirements

### Requirement: Guild Raids estimates each hero's damage per attack against the live target

With an active Guild Raid season, Guild Raids SHALL list each synced hero's expected damage per normal attack against the selected target, most damage first, using the hero's best weapon, synced rank, stars and worn items. Each hit SHALL be modelled as `max(r(D + C) − A, p·r(D + C)) − B` with `r` uniform in [0.8, 1.2], crit damage `C` only on a crit, armour `A`, pierce ratio `p` and block damage `B` only on a blocked hit (floored at 0). Hit k SHALL crit with chance c^k and be blocked with chance b^k. Damage whose type has the `NoBlocking` trait SHALL never be blocked. Abilities, buffs and team effects are not counted.

#### Scenario: Picking a target

- **GIVEN** an active season with a boss and two primes
- **WHEN** the player picks a prime in the target toggle
- **THEN** the list is ranked against that prime's armour and block at its live step

#### Scenario: Primes lower the boss's defence

- **GIVEN** a prime whose `bossStatPctDecrease` modifier on `fixedArmor` is active
- **WHEN** the boss is the target
- **THEN** its armour is shown lowered, with the armour before the modifier

### Requirement: Guild Raids flags armour, block and crit item choices per target

Each hero SHALL show "Barely past armor" when its low rolls fall under the armour breakpoint `A / (1 − p)`, "Under armor" when every roll does, and the share of damage the target's blocks take when it is at least 1%. When another eligible crit item of the worn one's rarity, at the worn level, adds at least 5% damage per attack on the target, the hero SHALL show that item and the gain.

#### Scenario: Knife near the breakpoint

- **GIVEN** a 6-hit hero wearing a 35% crit item, against a target whose armour lets only crits through
- **WHEN** the list is shown
- **THEN** the hero shows the 20% crit item of the same rarity with its gain
