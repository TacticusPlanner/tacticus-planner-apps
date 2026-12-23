## ADDED Requirements

### Requirement: The clear curve sets three depths

Team and unit estimates SHALL compare the power with each battle through a clear curve fitted to logged battles: a battle of NPC-adjusted power P is reached at ratio r when the balance-adjusted effective power is at least r × (P ÷ 100,000)^−0.1 × P. The curve SHALL replace the linear `powerRatio` rule of "Clear depth is estimated from effective power and battle power" wherever it is configured, with three ratios:

- **likely**, 1.1: the headline depth;
- **sure**, 2.47: the safe depth, where about nine in ten logged battles cleared;
- **stretch**, 0.64: the deepest battle still worth a try.

The ratios SHALL be web constants, refitted from logged results, and every change to them, to the exponent, to the balance correction, to an objective factor or to the NPC tiers SHALL change the curve version reported with logged battles.

#### Scenario: A battle a little above the team's power

- **GIVEN** a battle of power 100,000 and a balance-adjusted team power of 140,000
- **WHEN** the estimate is computed
- **THEN** the battle is within the headline depth (1.4 is above 1.1) and past the safe depth (1.4 is below 2.47)

#### Scenario: Out of reach

- **GIVEN** the same battle and a balance-adjusted team power of 60,000
- **WHEN** the estimate is computed
- **THEN** the battle is past the stretch depth (0.6 is below 0.64)

### Requirement: Objective factors lower the teams that cover a hard objective

A lane's objective SHALL be able to carry a power factor below 1, listed by event, lane and objective index. A team whose members all satisfy that objective SHALL compare its effective power × the factor with the curve; a team covering several listed objectives multiplies their factors. A team with a member that does not satisfy the objective, and a single unit's estimated clears, SHALL NOT be changed. Every team estimate on the lane SHALL use the factor (team cards, token plan, bonus attempts, suggestions, roster potential, upgrade impact, master table and plan wizard), while the power shown and logged stays the team's own.

An objective SHALL be listed only when at least 100 logged battles of teams covering it cleared 15 points or more below the curve's chance. The list holds Lysander Beta's Psyker objective at 0.55.

#### Scenario: Five psykers on Lysander Beta

- **GIVEN** a team of five psykers on Lysander's Beta lane with a balance-adjusted power of 200,000
- **WHEN** its depth is estimated
- **THEN** it is read as 110,000

#### Scenario: Four psykers and another unit

- **GIVEN** the same team with one psyker swapped for a unit without the trait
- **WHEN** its depth is estimated
- **THEN** no factor applies

#### Scenario: Another event's psykers

- **GIVEN** a team of five psykers on an event with no listed objective
- **WHEN** its depth is estimated
- **THEN** no factor applies
