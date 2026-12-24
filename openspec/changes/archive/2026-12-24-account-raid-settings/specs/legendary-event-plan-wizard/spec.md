## ADDED Requirements

### Requirement: The wizard follows the raid settings and says what they left out

The wizard's search and ready dates SHALL follow the account's Fewer raids, Raidable only and Raid locations settings (`plan-raid-settings`). The ready dates of ticked upgrades SHALL follow its raid order too, as the Goals page's dates do; the search SHALL estimate the upgrades one after the other whatever the order.

When Raidable only or Raid locations left out at least one unit's upgrade because a material it needs drops only at battles they rule out, the Upgrades step SHALL show a note above the list saying that the planning settings left out upgrades, for how many units (each counted once), and offer a control that opens Planning Settings. A material no reached battle drops SHALL NOT count. The note SHALL NOT show when nothing was left out.

Changing the settings from there SHALL run the search again and keep the player on the Upgrades step.

#### Scenario: A legendary material only the next battle drops

- **GIVEN** Raidable only is on, and upgrades of 2 units need materials whose only reached location is a manual battle
- **WHEN** the search ends
- **THEN** those upgrades are not recommended, and the note says the planning settings left out upgrades for 2 units

#### Scenario: Turning the setting off

- **GIVEN** the note is shown
- **WHEN** the player opens Planning Settings from it and turns Raidable only off
- **THEN** the search runs again with manual battles and the note is gone

#### Scenario: Locked, not left out

- **GIVEN** Raidable only is on and the only upgrade that can't be estimated needs a material no reached battle drops
- **THEN** the note is not shown
