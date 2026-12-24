## ADDED Requirements

### Requirement: The import offers a daily energy part

The dialog SHALL list a "Daily energy" part (the API's `planningSettings` part) after Goals, unchecked on the import page and checked in onboarding. Its description SHALL say that it replaces the amount in Planning Settings and can change goal dates. After an import that included it, raids and goal estimates SHALL use the imported amount without a manual reload. Each reason code the part can return SHALL have translated copy.

#### Scenario: Imported energy is used right away

- **GIVEN** a V1 profile on 638 energy and an account on 288
- **WHEN** the user imports the daily energy part and opens Plan > Goals
- **THEN** Planning Settings shows 638 and the goal estimates use it

#### Scenario: V1's amount isn't offered

- **WHEN** the part reports `Imported` with code `daily_energy_adjusted`
- **THEN** its row says the closest amount was set
