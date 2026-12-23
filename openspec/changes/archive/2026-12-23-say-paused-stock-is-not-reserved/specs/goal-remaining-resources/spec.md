## ADDED Requirements

### Requirement: A paused goal says its owned stock isn't set aside

A Paused goal that has not reached its target and shows at least one available/needed chip with some stock available SHALL say, as visible text directly under those chips, that the stock isn't set aside and active goals can use it. It SHALL be readable without hovering, on the goal's card and in the table's Remaining cell. No other goal SHALL show it, and neither SHALL a Paused goal whose chips show no owned stock.

#### Scenario: A paused goal above an active one

- **GIVEN** the player holds 35 Xenos Mythic orbs, a Paused Ascension goal needs 25 of them and an Active one ranked after it needs 40
- **WHEN** both render
- **THEN** the paused goal's orb chip reads 35/25 with the note under it, and the active goal's reads 35/40 without a note

#### Scenario: Resuming the paused goal

- **GIVEN** the same two goals
- **WHEN** the user resumes the paused one
- **THEN** its chip reads 35/25 without a note, and the other goal's chip reads 10/40

#### Scenario: Nothing owned

- **GIVEN** a Paused goal needs 25 Mythic orbs and the player holds none
- **WHEN** it renders
- **THEN** its chip reads 0/25 and no note shows

## MODIFIED Requirements

### Requirement: Orbs and Character ability badges show available/needed

For a goal in the plan, ascension orbs (per rarity, on an Ascension goal) and ability badges (per rarity, on a Character Ability goal) SHALL each render as an "available/needed" chip, the way V1 showed them ("16/20") and with the same pool logic as "Machine of War materials show available/needed": "needed" is the goal's own requirement, and "available" is the player's stock of that resource at the goal's turn in global priority order, not capped at needed. The chip renders even when the need is fully held. A goal that needs none of a resource shows no chip for it. A paused Character Ability goal shows its standalone need against the full stock; a paused Ascension goal, which is outside the orb allocation, does the same with its orbs. The plan-wide missing totals (Insights) are unchanged: they still count only the shortfall.

#### Scenario: Orbs fully held

- **GIVEN** an Ascension goal needs 10 Rare orbs and the player holds 35 that no higher-priority goal claims
- **WHEN** its chips render
- **THEN** the Rare orb chip reads 35/10

#### Scenario: Character badges partly held, in priority order

- **GIVEN** two Character Ability goals of Xenos units need 27 and 5 Epic ability badges, and the player holds 30 Xenos Epic badges
- **WHEN** both render
- **THEN** the higher-priority goal's badge chip reads 30/27 and the lower-priority goal's reads 3/5, and Insights counts 2 Epic badges missing
