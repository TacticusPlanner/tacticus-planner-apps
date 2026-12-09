## MODIFIED Requirements

### Requirement: The team is the featured hero plus the strongest eligible units

The suggested team SHALL be the featured hero followed by the eligible units with the highest capped power, up to `deploySlots` − 1, ties broken by unit id. When the battle has a `DamageType` d objective and neither the featured hero nor any picked unit deals d, the weakest picked unit SHALL be replaced by the strongest eligible unit that deals d, if one exists. Each member SHALL show its portrait, name, its rarity and stars and its rank at the cap as icons (the featured hero at the cap's own), as the enemy rows show theirs, and its capped power; a member below the cap SHALL say "below cap" to assistive technology. The team's footer SHALL show the clear estimate of `quest-event-clear-estimates` when the battle has one, else the team's total capped power.

#### Scenario: Five slots

- **GIVEN** Nubari battle 17 (Mythic, 5 slots, `NotTrait` Flying) and 10 eligible units
- **THEN** the team is Nubari and the 4 non-Flying eligible units with the highest capped power

#### Scenario: Damage type swap

- **GIVEN** a 3-slot battle with `DamageType` Bolter, a featured hero without Bolter, and the two strongest eligible units without Bolter
- **THEN** the weaker of the two is replaced by the strongest eligible Bolter unit
