## ADDED Requirements

### Requirement: Teams create goals for their units

Each team's "…" menu SHALL offer **Create goals** first, on its card, table row and phone row. It SHALL open the bulk goal dialog Collection's select mode uses (goal-creation-entry-points), listing the team's characters, core then flex, and then its Machines of War, each once. An owned unit SHALL start from its synced values and an unowned one from its starting rarity (a Machine of War from Common). A team's Incursion MoWs SHALL NOT be listed. Removing a unit SHALL change only the dialog's list. Create goals SHALL be left out of the menu while the roster has never synced, and disabled with the reason "This team has no units" on a second line for a team with no characters and no MoWs. Each run SHALL report `team_bulk_goals_created` with the unit count, goal count and failed unit count, and nothing else.

#### Scenario: Creating goals for a team

- **GIVEN** a synced roster with Marneus Calgar, and a team of Calgar (core), Titus (flex) and a Dreadnought for the Big Trakk Incursion
- **WHEN** the player selects Create goals on the team
- **THEN** the bulk goal dialog lists Calgar at his current values, then Titus and the Dreadnought as units to unlock, and not Big Trakk

#### Scenario: Removing a unit from the dialog

- **WHEN** the player removes Calgar in the dialog
- **THEN** the dialog no longer lists him and the team still has him

#### Scenario: No synced roster

- **GIVEN** the roster has never synced
- **WHEN** the player opens Teams
- **THEN** no team's menu offers Create goals

#### Scenario: A team with no units

- **GIVEN** a team with no characters and no MoWs
- **WHEN** the player opens its menu
- **THEN** Create goals is disabled, says "This team has no units" and opens nothing

## MODIFIED Requirements

### Requirement: The Teams page lists the player's teams as cards or a table

The page at `/my-game/teams` SHALL list the player's teams in their saved order, in one of two layouts the player switches between: **Cards** (default) and **Table**. Both layouts SHALL share the header, toolbar, filters, grouping and drag reorder, and switching SHALL keep the filters and the scroll position. On a phone the layouts SHALL be **Cards** and a compact **List**, and a saved Table preference SHALL show as List. The layout SHALL be remembered on this device.

A card SHALL show the team's name, position, mode badges, what a Campaign or Incursion team is for ("Campaign: Indomitus", "Incursions: Rukkatrukk"), its core characters, then its flex units (characters and MoWs) and its core MoW, each group labelled, its notes (up to two lines), and its status chips. Portraits SHALL be 40px and wrap rather than shrink. A table row SHALL show the position, the name with its modes on a second line (for a Campaign or Incursion team, what it is for instead) and its notes on a third, truncated, one cell per core character slot (an empty slot drawn as a dashed outline), the flex units, the core MoW and the status chips stacked in one cell; a row with no status chips (no issue, shared unit or cap) SHALL leave the status cell empty. Units the player has not unlocked SHALL be marked as locked. Every card, table row and phone row SHALL show one "More actions for {name}" menu holding Create goals, Edit team and, after a separator, Delete team; Edit team SHALL be the way into the editor, and, as on the Goals board, a tap elsewhere on a card or row SHALL open nothing. A card's name SHALL wrap to two lines rather than be cut short.

The page SHALL distinguish these states:

- Teams loading: a skeleton in the current layout, with the toolbar unavailable
- Teams failed to load: an error with a retry action, not the empty state
- No teams: "No teams yet." with one Create team action, and a secondary text link to the V1 import, whose back arrow returns to the Teams page
- Teams available but no synced roster: teams shown normally, without unit progression and without locked marks, plus a prompt to sync

#### Scenario: Flex units are separated

- **GIVEN** a team with 5 core and 2 flex characters, 1 core MoW and 1 flex MoW
- **WHEN** the page renders as cards
- **THEN** the card shows the 5 core characters, then a labelled flex group with the 2 characters and the flex MoW, and a labelled MoW group with the core MoW

#### Scenario: Table keeps empty slots

- **GIVEN** a team with 3 core characters and no issues
- **WHEN** the page renders as a table
- **THEN** its row shows 3 portraits and 2 dashed empty core slots, and its status cell is empty

#### Scenario: Layout is remembered

- **GIVEN** the player switched to Table and left the page
- **WHEN** they open Teams again on the same device
- **THEN** the teams are shown as a table

#### Scenario: Load failure is not an empty list

- **GIVEN** the teams request fails
- **WHEN** the page renders
- **THEN** it shows an error with Retry and does not show the empty state

#### Scenario: No synced roster

- **GIVEN** a player with teams and no synced roster
- **WHEN** the page renders
- **THEN** the teams are listed by unit portrait, no unit is marked locked, and a prompt offers to sync

#### Scenario: Actions are in one menu

- **WHEN** the player opens a team's "…" menu
- **THEN** it lists Create goals, Edit team and Delete team, and the card shows no other action buttons
