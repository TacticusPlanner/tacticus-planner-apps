## MODIFIED Requirements

### Requirement: Navigation search finds game entities

Desktop navigation search and mobile Menu search SHALL also match game entities from the synced game catalog: characters, Machines of War, NPCs (one per name, as the NPC Library lists them), guild raid bosses and primes, campaigns (one per tier, as the Campaigns Library lists them), and, for a visitor who can open Legendary Events, Legendary Events. Entities SHALL match from two typed characters, by their localized name and the other names players use for them, with the page ranking. Each kind SHALL be its own group, headed by its Library collection's name, listing at most 5 entities with their portrait, best match first. Groups SHALL be ordered with the action and page groups by their best match, actions then pages then entities on a tie. Opening an entity SHALL open its page. An entity whose page the menu already lists (a running Legendary Event) SHALL NOT be listed again. A catalog dataset that has not synced SHALL add nothing.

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
