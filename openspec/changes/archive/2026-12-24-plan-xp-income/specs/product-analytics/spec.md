## MODIFIED Requirements

### Requirement: Raid setting choices are reported

Changing a raid setting or the kind of XP income in Planning Settings SHALL report `planning_setting_changed` with the setting (`raidOrder`, `fewerRaids`, `raidableOnly`, `raidLocations` or `xpIncome`) and its new value: `byPriority` or `combined`, `on` or `off`, `allowed` or `leftOut`; for XP income `off`, `typed` or `calculator`, never the amount or the answers. It SHALL NOT say which campaign type or rarity a raid location is.

Turning a "Plan options" chip on or off SHALL report `daily_raids_plan_option_toggled` with what the chip does when on (`combineGoals`, `byPriority`, `fewerRaids`, `tiedLocations`, `raidableOnly`, `withManual` or `ceNodesOnly`) and whether it is now on.

#### Scenario: Choosing Combined

- **WHEN** the player chooses Combined in Planning Settings
- **THEN** `planning_setting_changed` is reported with setting `raidOrder` and value `combined`

#### Scenario: Switching to priority for one visit

- **GIVEN** the account's raid order is Combined
- **WHEN** the player turns on the By priority chip
- **THEN** `daily_raids_plan_option_toggled` is reported with option `byPriority` and is on

#### Scenario: Turning the XP calculator on

- **WHEN** the player chooses Calculator under XP income
- **THEN** `planning_setting_changed` is reported with setting `xpIncome` and value `calculator`, and nothing more is reported while they answer its questions
