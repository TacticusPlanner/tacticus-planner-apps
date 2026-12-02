## ADDED Requirements

### Requirement: Suggestions respect Mythic item binding

A suggestion that equips a Mythic item SHALL say that equipping binds it to the character. A slot holding a worn Mythic item SHALL only be suggested a higher level copy of the same item; that suggestion SHALL say it unbinds the worn copy, and the unbound copy SHALL become a spare for characters planned after it. A character SHALL NOT be suggested a Mythic item it already wears, or is suggested, in another slot. An "About binding" popover SHALL explain binding and unbinding, and that the planner can't tell which spare Mythic items are already bound.

#### Scenario: Equipping a Mythic spare

- **GIVEN** a Mythic character with an empty Crit slot and a spare Mythic crit item
- **WHEN** the player opens Suggestions
- **THEN** the row reads "Equipping binds it to" the character, with an "About binding" popover

#### Scenario: A higher level copy of a worn Mythic item

- **GIVEN** a character wearing a Mythic item at level 3 and a spare copy of it at level 5, and a second Mythic character with that slot empty
- **WHEN** the player opens Suggestions
- **THEN** the first character is suggested the level 5 copy, which "unbinds the Lv 3 copy", and the second character is suggested the level 3 copy

#### Scenario: A different item for a worn Mythic slot

- **GIVEN** a character wearing a Mythic item and a spare of a different Mythic item with more Power
- **WHEN** the player opens Suggestions
- **THEN** no swap is suggested for that slot
