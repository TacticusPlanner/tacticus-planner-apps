## ADDED Requirements

### Requirement: Players choose what Legendary Event unit tiles show

The Legendary Event settings dialog SHALL carry a **Unit tiles** section: one switch per tile part (Portrait, Name, Rarity, Rank, Rank shading, Active ability, Passive ability, Healer / Mechanic, Relic) and a preview chip drawn with the current choice. Each switch SHALL save at once to the account's `legendaryEventTileHidden` setting (its own field, not the shared preferences). Every part SHALL default to shown.

#### Scenario: Hiding a part

- **GIVEN** every tile part is shown
- **WHEN** the player turns Name off in the Unit tiles settings
- **THEN** the preview chip and every unit chip on the Legendary Events pages drop the name, and the account's `legendaryEventTileHidden` lists `Name`

### Requirement: A unit tile keeps its portrait or its name

While the portrait or the name is hidden, the other one's switch SHALL be disabled. A place that names the unit itself (the team picker) SHALL keep the chip's portrait whatever the view.

#### Scenario: Portrait hidden

- **GIVEN** the player hid the portrait
- **WHEN** the Unit tiles settings show
- **THEN** the Name switch is on and disabled

### Requirement: Every Legendary Event unit chip follows the unit tile view

Every unit chip on the Legendary Events pages (the Event board, team cards, the team picker, token cards, the plan wizard's Teams step and the team suggestions dialog) SHALL leave out each part the view hides. Its accessible name SHALL keep the full description.

#### Scenario: Ability levels hidden

- **GIVEN** the player hid Active ability and Passive ability
- **WHEN** a team card renders an owned unit
- **THEN** its chip shows no "A" or "P" level, and its accessible name still lists both levels

#### Scenario: Shading off

- **GIVEN** the player hid Rank shading
- **WHEN** the Event board renders
- **THEN** no owned chip is tinted in its rank colour

### Requirement: A unit chip shows the equipped relic

With Relic shown, an owned unit's chip SHALL show the relic the unit has equipped, beside its Healer / Mechanic icons. Without the portrait, a shown rarity badge SHALL take the portrait's place.

#### Scenario: Relic equipped

- **GIVEN** the player owns a unit with a relic equipped and Relic is shown
- **WHEN** its chip renders with room for its icons
- **THEN** the chip shows the relic's icon

## REMOVED Requirements

### Requirement: Rank shading on unit chips is a per-browser setting

**Reason**: Rank shading is now one of the account's unit tile parts (see "Players choose what Legendary Event unit tiles show"), and its switch moves from the Event board into the Unit tiles settings.

**Migration**: Shading stays on by default. A browser's earlier "off" is not carried over; the player turns Rank shading off once in the Unit tiles settings, or imports it from V1.
