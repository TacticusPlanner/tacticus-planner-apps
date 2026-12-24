## ADDED Requirements

### Requirement: Predicted materials are explained where they are listed

The resources a goal needs in the Create and Edit goal dialogs, and a goal's materials list, SHALL show the Unconfirmed chip and its explanation written out when a Rank target is Adamantine III or a Machine of War ability target is above 60. It SHALL be readable without hovering, so touch users see it too, and SHALL show also when nothing is left to farm or the unit isn't owned or synced.

#### Scenario: Editing a goal to Adamantine III

- **WHEN** the user opens Edit goal for a Rank goal to Adamantine III
- **THEN** "Resources needed" says that Adamantine III isn't in the game yet and that its upgrades are predicted from Adamantine I → II

#### Scenario: Released target

- **WHEN** the target is Adamantine II
- **THEN** no such note shows
