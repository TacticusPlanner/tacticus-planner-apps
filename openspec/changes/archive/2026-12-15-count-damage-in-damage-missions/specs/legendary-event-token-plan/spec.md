## MODIFIED Requirements

### Requirement: Missions order swaps

On a battle its team clears for sure by the clear estimate (the battle within the team's estimated sure depth), a Missions order token (see Missions order) MAY be played with a swapped lineup when that moves a current mission further than the team's own lineup. A swap SHALL replace a member that does not count for the mission with an owned unit that does, allowed on the lane and meeting every objective the team plays (so the token clears the same cells), picking at each step the pair that keeps the estimate's sure depth highest (for a damage mission, then the unit dealing the larger share of the damage type), and the swapped lineup's estimated sure depth SHALL still reach the battle (it stays a Safe clear). Only missions whose progress depends on the members are swapped for (abilities with an alliance, defeats with an alliance or damage type, damage type, wins without a trait); ability and damage missions keep swapping while a member does not count, the others stop at the first counting member (or, for a win without a trait, once no member has it). There SHALL be no swap on a Likely clear, a team with no estimate, or a battle-only mission. The plan's teams SHALL NOT change: a swap is a suggestion for that battle. A token's swaps SHALL show as "Swap A → B" on its Token plan and Up next rows, and consecutive tokens with different swaps SHALL NOT share a row.

#### Scenario: Swap on a safe clear

- **GIVEN** a team of five Imperial units that clears battles 1-5 for sure (6 at the headline), the current mission "Use 20 abilities with Chaos", and two owned Chaos units that keep battles 1-4 safe together and battle 5 safe alone
- **WHEN** the Missions order is built
- **THEN** battles 3 and 4 swap both Chaos units in, battle 5 swaps one, and battle 6 (a Likely clear) swaps none

#### Scenario: Damage mission swaps

- **GIVEN** a team of two Physical units on a Safe clear, the current mission "Deal 25k Psychic damage", and two owned Psychic units, one dealing only Psychic damage and one half Psychic, that keep the same sure depth
- **WHEN** the team's swaps are built
- **THEN** the first swap plays the all-Psychic unit and the second the half-Psychic one
