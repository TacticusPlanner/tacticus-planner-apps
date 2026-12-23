# predicted-progression Specification

## Purpose

Planning game data the game has not released yet (Adamantine III rank-ups and Machine of War ability levels 61-65) from the API's predicted rows, and marking it as unconfirmed.

## Requirements

### Requirement: Adamantine III can be planned from its predicted rank-up row

The rank ladder SHALL end at Adamantine III and a Mythic character's rank cap SHALL be Adamantine III, so Rank, Upgrade and bulk goals, milestones and Library › Character lookup offer it. Its upgrades SHALL be the served rank-up row for Adamantine II (predicted by the API) and its XP level requirement SHALL be the highest slot level of the Adamantine II row (65).

#### Scenario: Rank goal to Adamantine III

- **WHEN** a user creates a Rank goal for an Adamantine II Mythic character
- **THEN** Adamantine III is offered as the target and its six upgrades are planned

### Requirement: Roster views cap ranks at the highest released rank

Views of a player's actual roster (guild raid thresholds, Guild War enemy drafts, Collection tiers and quick filters, Legendary Event upgrade steps, quest tier caps) SHALL cap ranks at the highest released rank, Adamantine II.

#### Scenario: Roster views keep the released cap

- **WHEN** a Mythic character's top rank is shown in Collection tiers
- **THEN** the tier tops out at Adamantine II

### Requirement: A Machine of War's abilities can be planned to level 65

A Machine of War's ability goals, milestones, bulk goals and Edit goal SHALL accept levels up to 65, and a Mythic Machine of War's rarity cap SHALL be 65. Characters SHALL stay at 60. Levels 61-65 SHALL use the served predicted cost rungs and recipes.

#### Scenario: MoW ability goal past 60

- **WHEN** a user raises a Mythic Machine of War's Primary ability target to 63
- **THEN** the target is valid and the goal's costs include the predicted rungs 61-63

#### Scenario: Character stays at 60

- **WHEN** a user steps a character's ability target up at 60
- **THEN** the increase button is disabled

### Requirement: Predicted data carries an Unconfirmed chip

Every labelled Adamantine III rank badge, every Rank target of Adamantine III on the Goals board, and every Machine of War ability target above 60 (target steppers, milestone options, the goal summary, the Goals board) SHALL show an "Unconfirmed" chip whose hover title explains the prediction. An icon-only rank badge SHALL show no chip.

#### Scenario: Rank picker option

- **WHEN** a user opens a rank picker that lists Adamantine III
- **THEN** the option reads Adamantine III with the Unconfirmed chip

### Requirement: Library calculators explain predicted ranges

Library › Character lookup SHALL show the Unconfirmed chip with the explanation when its range ends at Adamantine III, and the Machine of War calculator when an ability's To level is above 60.

#### Scenario: MoW calculator note

- **WHEN** a user sets a Machine of War ability's To level to 62 in the Library
- **THEN** the range shows the Unconfirmed chip and the explanation that levels above 60 are predicted

### Requirement: Predicted materials are explained where they are listed

The resources a goal needs in the Create and Edit goal dialogs, and a goal's materials list, SHALL show the Unconfirmed chip and its explanation written out when a Rank target is Adamantine III or a Machine of War ability target is above 60. It SHALL be readable without hovering, so touch users see it too, and SHALL show also when nothing is left to farm or the unit isn't owned or synced.

#### Scenario: Editing a goal to Adamantine III

- **WHEN** the user opens Edit goal for a Rank goal to Adamantine III
- **THEN** "Resources needed" says that Adamantine III isn't in the game yet and that its upgrades are predicted from Adamantine I → II

#### Scenario: Released target

- **WHEN** the target is Adamantine II
- **THEN** no such note shows
