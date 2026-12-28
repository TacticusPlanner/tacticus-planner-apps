## ADDED Requirements

### Requirement: Onslaught supplies a locked unit only after its Unlock goal

A unit that is not in the player's roster SHALL get no Onslaught supply before it is unlocked, in every estimate consumer (Today, Schedule, Goals/Insights, per-project estimates, the Legendary Event plan wizard). Its Ascension goal's Onslaught supply, regular and Mythic, SHALL start on the day after the plan's Unlock goal for that unit is done, and SHALL NOT start on Day 1. An Unlock goal with nothing left to farm SHALL let the supply start on Day 2. Until then the unit SHALL take no runs from the shared pool, so they go to the next goal in priority order.

Onslaught SHALL supply nothing, and count no tokens, when nothing dates the unlock: the plan has no Unlock goal for the unit, that goal cannot be finished, or the unit is a Machine of War. A goal waiting for an Unlock goal that is left out of the plan's completion date SHALL be left out with it.

The goal-creation preview of a combined Unlock and Ascension goal SHALL hold a character's Onslaught supply back the same way, by the unlock's own estimate.

Assumptions:

- Onslaught pays shards only to the unit deployed, and only an owned unit can be deployed.
- The player unlocks the unit on the day its last shard is farmed.
- A Machine of War's unlock cost is not in the catalog.

Worked example: Kharn is locked. His Unlock goal (priority 1) needs 10 shards at 5 a day from a shop, so it is done on Day 2. His Ascension goal (priority 2) needs 6 shards at 4 per run, and owned Calgar's (priority 3) 9 shards at 2 per run, at 1.5 runs per day. Days 1 and 2 give Calgar 1.5 runs (3 shards) each. Day 3 gives Kharn 1.5 runs (1.5 × 4 = 6 shards), which completes his goal. Day 4 gives Calgar his last 3 shards.

#### Scenario: Tokens go to the next goal until the unlock

- **GIVEN** the worked example's goals
- **WHEN** the plan is computed
- **THEN** Calgar has the Onslaught runs of Days 1, 2 and 4, and Kharn those of Day 3

#### Scenario: Locked character without an Unlock goal

- **GIVEN** an Ascension goal with Onslaught selected for a locked character, and no Unlock goal for it
- **WHEN** the user opens Raids
- **THEN** no day has an Onslaught run for that character, and the next goal gets the runs

#### Scenario: Every unlock shard is owned

- **GIVEN** a locked character with all its unlock shards, an Unlock goal and an Ascension goal with Onslaught selected
- **WHEN** the plan is computed
- **THEN** Day 1 has no Onslaught run for it, and its runs start on Day 2

#### Scenario: The Unlock goal cannot be finished

- **GIVEN** the Unlock goal's shards have no source
- **WHEN** the plan is computed
- **THEN** the character gets no Onslaught run, and its Ascension goal is blocked when Onslaught was its only source

### Requirement: A goal with campaigns off leaves the unit's nodes to its other goals

When two goals need the same character's shards and only one of them has the Campaign source selected, the system SHALL farm that character's campaign nodes for the goal that selected them, whichever goal ranks first, and SHALL NOT raid for the other one. Combine goals pools both goals' shards and SHALL farm the pool at the selecting goal's nodes.

#### Scenario: Unlock by campaign, ascend by Onslaught

- **GIVEN** a locked character's Unlock goal with the Campaign source and its Ascension goal with only Onslaught
- **WHEN** the plan is computed
- **THEN** the Unlock goal is raided for and gets a date, and no raid is credited to the Ascension goal
