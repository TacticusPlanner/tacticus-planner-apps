## MODIFIED Requirements

### Requirement: Navigation search finds game entities

Desktop navigation search and mobile Menu search SHALL also match game entities from the synced game catalog: factions (those of the characters, Machines of War and NPCs, also matched by their id's words, such as "Sisterhood"), characters, Machines of War, NPCs (one per name, as the NPC Library lists them), guild raid bosses and primes, campaigns (one per tier, as the Campaigns Library lists them), and, for a visitor who can open Legendary Events, Legendary Events. Entities SHALL match from two typed characters, by their localized name and the other names players use for them, with the page ranking. Each kind SHALL be its own group, headed by its Library collection's name, listing at most 5 entities with their portrait, best match first. Groups SHALL be ordered with the action and page groups by their best match, actions then pages then entities on a tie. Opening an entity SHALL open its page; opening a faction SHALL open Library › Characters filtered to it. An entity whose page the menu already lists (a running Legendary Event) SHALL NOT be listed again. A catalog dataset that has not synced SHALL add nothing.

#### Scenario: A unit name finds the unit

- **WHEN** a user searches for "ragnar"
- **THEN** a Characters group lists Ragnar, and choosing it opens `/library/characters/<id>`

#### Scenario: Raid bosses and NPCs

- **WHEN** a user searches for "belis"
- **THEN** an NPCs group lists Belisarius Cawl and a Guild Raid Bosses group lists Belisarius

#### Scenario: A campaign name finds the campaign

- **WHEN** a user searches for "indomitus elite"
- **THEN** a Campaigns group lists Indomitus Elite, and choosing it opens `/library/campaigns/elite1`

#### Scenario: One letter lists no entities

- **WHEN** a user types one letter
- **THEN** no entity group is listed

### Requirement: A unit result leads to a goal or Collection

When a character or Machine of War matches by its own names, the group of the best matching unit SHALL end with "Create goal for <unit>", for a visitor who can create goals, and "Find '<query>' in Collection", for a visitor who can open Collection. The unit's page SHALL stay above them, so Enter opens it. "Create goal for <unit>" SHALL open the new goal form with that unit selected, after search closes, as Create goal does. "Find '<query>' in Collection" SHALL open Collection filtered by the query.

#### Scenario: Create a goal for the unit found

- **WHEN** a signed-in user searches for "calgar" and chooses "Create goal for Calgar"
- **THEN** search closes and the new goal form opens with Calgar selected

#### Scenario: Hand off to Collection

- **WHEN** a user searches for "calgar" and chooses "Find “calgar” in Collection"
- **THEN** Collection opens with its search set to "calgar"

## ADDED Requirements

### Requirement: A faction query lists the faction's units

From three typed characters, when the query matches a faction's name at the start of a word, navigation search SHALL also list that faction's characters, Machines of War and NPCs in their groups, after the units matched by their own names. When the query matches one faction better than every other, every unit of that faction SHALL be listed, past the limit of 5 per group; otherwise the limit applies. A faction row SHALL show the faction's emblem and, on the highlighted row, how many characters, Machines of War and NPCs it has.

#### Scenario: Black Legion lists its units

- **WHEN** a user searches for "black legion"
- **THEN** a Factions group lists Black Legion, and the Characters, Machines of War and NPCs groups list every Black Legion unit

#### Scenario: Several factions keep the limit

- **WHEN** a user searches for "black"
- **THEN** the Factions group lists Black Legion and Black Templars, and the Characters group lists at most 5 of their characters
