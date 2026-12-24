## RENAMED Requirements

- FROM: `### Requirement: The import offers a daily energy part`
- TO: `### Requirement: The import offers a raid settings part`

## MODIFIED Requirements

### Requirement: The import offers a raid settings part

The dialog SHALL list a "Raid settings" part (the API's `planningSettings` part) after Goals, unchecked on the import page and checked in onboarding. It covers V1's daily energy, raid order, Fewer raids and custom location matrix. Its description SHALL say that it replaces those values in Planning Settings and can change goal dates. After an import that included it, raids and goal estimates SHALL use the imported values without a manual reload. Each reason code the part can return SHALL have translated copy.

#### Scenario: Imported energy is used right away

- **GIVEN** a V1 profile on 638 energy and an account on 288
- **WHEN** the user imports the raid settings part and opens Plan > Goals
- **THEN** Planning Settings shows 638 and the goal estimates use it

#### Scenario: V1's amount isn't offered

- **WHEN** the part reports `Imported` with code `daily_energy_adjusted`
- **THEN** its row says the closest amount was set

#### Scenario: V1 used All locations

- **WHEN** the part reports `Imported` with code `all_locations_not_supported`
- **THEN** its row says that V2 has no All locations strategy and plans the cheapest locations instead

#### Scenario: V1 used Custom

- **WHEN** the part reports `Imported` with code `custom_uses_least_energy`
- **THEN** its row says that plans here use the cheapest of the allowed locations
