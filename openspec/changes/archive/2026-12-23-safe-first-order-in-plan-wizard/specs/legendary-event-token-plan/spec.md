## MODIFIED Requirements

### Requirement: Safe-first order

The token plan SHALL also offer a **Safe first** order: the same planned tokens (after the safest path to the run's milestone), re-sorted inside each run section (the whole plan without a token supply) into three tiers: (0) safe clears: tokens not flagged Maybe within the team's safe depth, or of a team with a manual depth or an estimate without bands; (1) likely clears, past the team's estimated safe depth; (2) tokens flagged Maybe. In the 1-click plan (the plan wizard's Review step) each token SHALL be read against its team's safe depth on the run it is spent in, estimated on that run's projected roster; a depth set in the wizard SHALL count as safe throughout, and so SHALL a kept team's battles up to its stored depth, also when its estimate is deeper. Plan order SHALL stay within a tier. A token SHALL never move ahead of the planned token that wins the battle before it nor of an earlier planned token on its own battle, so every token keeps its cells and points and each run its tokens and points. Running points and forecast markers SHALL follow the new order. The Points order, the Run forecast and the Missions order SHALL stay as they are. The Order switch SHALL never list an order that does not exist.

#### Scenario: Likely clear moves to the end of the run

- **WHEN** the worked Uthar example (Five estimated depth 6, safe depth 5) is read in Safe first order
- **THEN** the tokens are Melee → battles 3, 4, 5, 2 and 1, then Five → battle 6 (+191, running 6,136), 1,136 points in all, while the Points order still plays Five's battle 6 fourth

#### Scenario: A safe token waits for the likely clear that opens its battle

- **GIVEN** Strong plays Alpha battle 4 past its safe depth and a second team then adds its objectives on battle 4
- **WHEN** the plan is read in Safe first order
- **THEN** the second team's battle 4 token still follows Strong's, and the run's other safe tokens come before both

#### Scenario: Maybe clear tokens last

- **GIVEN** a token flagged Maybe, a likely clear and a safe clear in the same run
- **WHEN** the plan is read in Safe first order
- **THEN** the order is the safe clear, the likely clear, then the Maybe token

#### Scenario: Each run re-sorts on its own

- **GIVEN** a likely clear in run 2's section and a safe clear in run 3's
- **WHEN** the plan is read in Safe first order
- **THEN** no token moves from one run's section to another

#### Scenario: Safe first on the plan wizard's Review step

- **GIVEN** the plan wizard's Review step with the Token plan open in Points order, and a team whose battle 12 is past its safe depth for run 3
- **WHEN** the user picks Safe first
- **THEN** Safe first is selected, run 3 lists its safe clears before that battle 12, and the run keeps its tokens, points and end

#### Scenario: An upgrade makes a battle safe by a later run

- **GIVEN** a draft team safe through battle 5 in run 2 and, with an upgrade ready before run 3, through battle 7 in run 3
- **WHEN** the wizard's token plan is read in Safe first order
- **THEN** its battle 6 is a likely clear in run 2, and its battle 7 a safe clear in run 3
