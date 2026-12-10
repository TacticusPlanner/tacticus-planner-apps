## ADDED Requirements

### Requirement: Phone navigation taps are a declared event

The client SHALL report `mobile_nav_tapped` when a user taps a phone bottom bar slot (a section, Create goal, Sync or Sign up), the Menu button or the V2 header's page picker, with the tap's target (`home`, `plan`, `dailies`, `legendaryEvents`, `library`, `myGame`, `createGoal`, `sync`, `signUp`, `menu` or `pagePicker`) and which phone navigation drew it (`nav_version` `v1` or `v2`). It SHALL carry nothing else.

#### Scenario: Syncing from today's bar

- **WHEN** an identified user taps Sync on today's phone bottom bar
- **THEN** `mobile_nav_tapped` is reported with target `sync` and nav version `v1`

#### Scenario: Opening the page picker

- **WHEN** an identified user taps the V2 header's title
- **THEN** `mobile_nav_tapped` is reported with target `pagePicker` and nav version `v2`
